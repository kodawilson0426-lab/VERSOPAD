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
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  saveDocument,
  shareFile,
  shareText,
} from "../native/bridge";
import type { DocumentMetadataV3, VersoDocumentV3 } from "../native/bridge";
import { VersoEditor, getSections } from "../editor";
import type { VersoEditorHandle } from "../editor";
import { docJsonToText } from "../editor/text";
import { SaveStatus } from "../components/SaveStatus";
import type { SaveState } from "../components/SaveStatus";
import { StatsBar } from "../components/StatsBar";
import { StructureRail } from "../components/StructureRail";
import { WordLab } from "../components/WordLab";
import { SearchReplaceBar } from "../components/SearchReplaceBar";
import { FlowView } from "../components/FlowView";
import { PerformanceStrip } from "../components/PerformanceStrip";
import { BoardView, GoalEditor } from "../components/BoardView";
import { EntityPanel } from "../components/EntityPanel";
import { HistoryPanel } from "../components/HistoryPanel";
import { ClipboardPanel } from "../components/ClipboardPanel";
import { CommandPalette } from "../components/CommandPalette";
import type { PaletteCommand } from "../components/CommandPalette";
import { sectionsFromBodyJson } from "../components/sections";
import { analyzeTextM1, listOverridesM1 } from "../components/m1Bridge";
import { importFromFile } from "../components/importExport";
import { errorMessage, isNotFound, pluralize } from "../components/format";
import {
  isPrivateDocument,
  prepareExport,
  prepareOpen,
  prepareSave,
} from "../journal/session";
import type { PrivateDocumentSession } from "../journal/session";
import {
  createClipboardStore,
  createSnapshotStore,
  insertTextFor,
  presentationFromSections,
} from "../creative";
import type { Clip, SnapshotSummary } from "../creative";
import { PresentationView } from "../creative/PresentationView";
import {
  buildBoardCards,
  countWords,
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
  ScreenplayView,
  buildBeatCards,
  extractCharacters,
  extractScenes,
  fromVersoPadDocument,
} from "../screenplay";
import {
  DOC_TYPE_LABELS,
  SECTION_KINDS_BY_DOC_TYPE,
  beatsPerBarFromMetadata,
  blobToBase64,
  buildCanvasCommands,
  buildExport,
  bytesToBase64,
  cleanMetadata,
  editorPlaceholder,
  exportFormatsFor,
  lineUnitLabel,
  mergeMetadata,
  parseTagsInput,
  privateGates,
  reorderBodyJsonSections,
  sceneReorderSectionIds,
  sectionAtLine,
  sectionKindLabel,
} from "./canvasWiring";
import type { CanvasExportFormat } from "./canvasWiring";
import {
  AlertIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  BoardIcon,
  CheckIcon,
  ClipIcon,
  CloseIcon,
  CommandIcon,
  EntityIcon,
  FlowIcon,
  FocusIcon,
  HistoryIcon,
  ImportIcon,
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
  UndoIcon,
  WordLabIcon,
} from "../icons";

const AUTOSAVE_DEBOUNCE_MS = 800;
const ANALYSIS_DEBOUNCE_MS = 400;
const CHROME_HIDE_DELAY_MS = 1200;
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
  | "board"
  | "entities"
  | "history"
  | "clips"
  | "screenplay"
  | "details";

const TOOL_TABS: { id: ToolTab; label: string; Icon: typeof FlowIcon }[] = [
  { id: "flow", label: "Flow", Icon: FlowIcon },
  { id: "perform", label: "Perform", Icon: PerformIcon },
  { id: "board", label: "Board", Icon: BoardIcon },
  { id: "entities", label: "People & places", Icon: EntityIcon },
  { id: "history", label: "History", Icon: HistoryIcon },
  { id: "clips", label: "Clipboard", Icon: ClipIcon },
  { id: "screenplay", label: "Screenplay", Icon: ScreenplayIcon },
  { id: "details", label: "Details", Icon: TagIcon },
];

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
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [sections, setSections] = useState<SectionInfo[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);

  /* Tool state */
  const [strictness, setStrictness] = useState<number>(initialStrictness);
  const [overrides, setOverrides] = useState<PronunciationOverrides>({});
  const [focusMode, setFocusMode] = useState(false);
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
  const [toolTab, setToolTab] = useState<ToolTab | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [railSelectedId, setRailSelectedId] = useState<string | null>(null);
  const [railMenu, setRailMenu] = useState<"add" | "kind" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  /* Drawer data (refreshed on open / after writes) */
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [entities, setEntities] = useState<BoardEntity[]>([]);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [tagsInput, setTagsInput] = useState("");
  const [folderInput, setFolderInput] = useState("");
  const [bpmInput, setBpmInput] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [timeSigInput, setTimeSigInput] = useState("");

  const snapshotStoreRef = useRef(createSnapshotStore());
  const clipboardStoreRef = useRef(createClipboardStore());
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

  const gates = privateGates(isPrivate, analysisOptedIn);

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
    toolsOpenRef.current =
      wordLabOpen ||
      searchOpen ||
      exportMenuOpen ||
      toolTab !== null ||
      paletteOpen ||
      presenting;
    if (toolsOpenRef.current) setChromeHidden(false);
  }, [exportMenuOpen, paletteOpen, presenting, searchOpen, toolTab, wordLabOpen]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      if (analysisTimerRef.current !== null) {
        window.clearTimeout(analysisTimerRef.current);
      }
      if (chromeTimerRef.current !== null) {
        window.clearTimeout(chromeTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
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
          overrides: overridesRef.current,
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
    }, ANALYSIS_DEBOUNCE_MS);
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
    setSaveStateBoth("saving");

    const promise = (async (): Promise<boolean> => {
      try {
        const payload = await prepareSave(snapshot, privateSession);
        const saved = await saveDocument(payload);
        storedRef.current = saved;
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
        if (mountedRef.current) setSaveError(errorMessage(error));
        setSaveStateBoth("error");
        return false;
      }
    })();

    inFlightSaveRef.current = promise;
    const ok = await promise;
    if (inFlightSaveRef.current === promise) inFlightSaveRef.current = null;
    if (ok && dirtyRef.current) return flushSave();
    return ok;
  }, [currentFields, privateSession, setSaveStateBoth]);

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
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
      metadataRef.current = next;
      setMetadata(next);
      if (immediate) {
        dirtyRef.current = true;
        void flushSave();
      } else {
        scheduleSave();
      }
    },
    [flushSave, scheduleSave],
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
      setSaveError(null);
      setSaveStateBoth("saved");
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
        setLastSavedAt(doc.updatedAt);
        const opened = await prepareOpen(doc, { session: privateSession });
        if (cancelled) return;
        if (opened.status === "locked") {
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

  // Locking (manual / auto / App background lockAll) drops plaintext.
  useEffect(() => {
    const unsubscribe = privateSession.subscribe((event) => {
      if (event.id !== documentId || !isPrivateRef.current) return;
      const hadUnsaved = dirtyRef.current;
      titleRef.current = "";
      bodyJsonRef.current = "";
      bodyTextRef.current = "";
      metadataRef.current = {};
      dirtyRef.current = false;
      analysisSeqRef.current += 1;
      setTitle("");
      setMetadata({});
      setBodyText("");
      setInitialBodyJson(null);
      setAnalysis(null);
      setSections([]);
      setActiveSectionId(null);
      setToolTab(null);
      setWordLabOpen(false);
      setPaletteOpen(false);
      setPresenting(false);
      setExportMenuOpen(false);
      setPendingExport(null);
      analysisOptedInRef.current = false;
      setAnalysisOptedIn(false);
      setPassphrase("");
      setLockNotice(
        hadUnsaved
          ? "Locked. Changes since the last save were not kept — the stored entry is unchanged."
          : "Locked. Enter your passphrase to keep writing.",
      );
      setLockedPrivate(true);
      setSaveStateBoth("saved");
    });
    return unsubscribe;
  }, [documentId, privateSession, setSaveStateBoth]);

  const lockNow = useCallback(async () => {
    await flushSave();
    privateSession.lock(documentId);
  }, [documentId, flushSave, privateSession]);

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

  const handleBack = useCallback(async () => {
    const ok = await flushSave();
    if (ok) {
      onBack();
    } else if (mountedRef.current) {
      setShowLeavePrompt(true);
    }
  }, [flushSave, onBack]);

  useEffect(() => {
    registerBackHandler(handleBack);
    return () => registerBackHandler(null);
  }, [handleBack, registerBackHandler]);

  const retrySaveAndLeave = useCallback(async () => {
    setShowLeavePrompt(false);
    const ok = await flushSave();
    if (ok) onBack();
    else if (mountedRef.current) setShowLeavePrompt(true);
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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
    (bodyJson: string, text: string, nextSections?: SectionInfo[]) => {
      if (bodyJson === bodyJsonRef.current && text === bodyTextRef.current) {
        return;
      }
      bodyJsonRef.current = bodyJson;
      bodyTextRef.current = text;
      setBodyText(text);
      setSections(nextSections ?? readSections(bodyJson));
      touchPrivate();
      scheduleSave();
      scheduleAnalysis();
      scheduleChromeHide();
    },
    [scheduleAnalysis, scheduleChromeHide, scheduleSave, touchPrivate],
  );

  /** Replace the whole body (restore / reorder) via editor remount. */
  const applyBody = useCallback(
    (nextTitle: string, bodyJson: string, text: string) => {
      titleRef.current = nextTitle;
      bodyJsonRef.current = bodyJson;
      bodyTextRef.current = text;
      setTitle(nextTitle);
      setBodyText(text);
      setInitialBodyJson(bodyJson);
      setEditorNonce((nonce) => nonce + 1);
      setSections(readSections(bodyJson));
      touchPrivate();
      scheduleSave();
      scheduleAnalysis();
    },
    [scheduleAnalysis, scheduleSave, touchPrivate],
  );

  const rhymeGroups = useMemo<(number | null)[]>(
    () =>
      analysis && gates.canAnalyze
        ? analysis.lines.map((line) =>
            line.rhymeGroup >= 0 ? line.rhymeGroup : null,
          )
        : [],
    [analysis, gates.canAnalyze],
  );

  const jumpToSection = useCallback((id: string) => {
    setActiveSectionId(id);
    editorRef.current?.scrollToSection(id);
  }, []);

  /**
   * Insert text at the editor cursor. The editor handle has no insert
   * method (I3 owns the editor), so this focuses the ProseMirror surface
   * and uses the platform insertText command, which ProseMirror handles
   * as a normal edit. Returns false when that path is unavailable so
   * callers can fall back honestly (copy + toast).
   */
  /** Remember the editor selection before a sheet/palette takes focus. */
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

  const insertTextAtCursor = useCallback((text: string): boolean => {
    const surface =
      editorWrapRef.current?.querySelector<HTMLElement>(".ProseMirror");
    if (!surface) return false;
    surface.focus();
    const saved = savedRangeRef.current;
    if (saved && surface.contains(saved.startContainer)) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(saved);
    }
    try {
      return document.execCommand("insertText", false, text);
    } catch {
      return false;
    }
  }, []);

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

  const refreshEntities = useCallback(() => {
    setEntities(
      isPrivateRef.current
        ? []
        : entityStoreRef.current.loadForDocument(documentId),
    );
  }, [documentId]);

  const openTool = useCallback(
    (tab: ToolTab) => {
      captureEditorSelection();
      setExportMenuOpen(false);
      setToolTab(tab);
      if (tab === "history") refreshSnapshots();
      if (tab === "clips") refreshClips();
      if (tab === "entities" || tab === "board") refreshEntities();
      if (tab === "details") {
        const meta = metadataRef.current;
        setTagsInput((meta.tags ?? []).join(", "));
        setFolderInput(meta.folder ?? "");
        setBpmInput(meta.bpm !== undefined ? String(meta.bpm) : "");
        setKeyInput(meta.key ?? "");
        setTimeSigInput(meta.timeSignature ?? "");
        setDetailsError(null);
      }
    },
    [captureEditorSelection, refreshClips, refreshEntities, refreshSnapshots],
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
    if (tab.id === "perform") return docType === "song" || docType === "poem";
    if (tab.id === "screenplay") return docType === "screenplay";
    return true;
  });

  /* ---------- Word Lab / search ---------- */

  const openWordLab = useCallback(() => {
    captureEditorSelection();
    const selected = window.getSelection()?.toString().trim() ?? "";
    const selectedWord = selected.match(/[A-Za-z]+(?:'[A-Za-z]+)*/)?.[0] ?? "";
    const lastEndWord =
      [...(analysis?.lines ?? [])].reverse().find((l) => l.endWord)
        ?.endWord ?? "";
    const lastTextWord =
      bodyTextRef.current.trim().match(/([A-Za-z]+(?:'[A-Za-z]+)*)\s*$/)?.[1] ?? "";
    setWordLabSeed(selectedWord || lastEndWord || lastTextWord);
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

  const commands = useMemo<PaletteCommand[]>(
    () =>
      buildCanvasCommands({
        docType,
        isPrivate,
        gates,
        focusMode,
        sections,
      }),
    [docType, focusMode, gates, isPrivate, sections],
  );

  const runCommand = useCallback(
    (command: PaletteCommand) => {
      const id = command.id;
      if (id.startsWith("tool:")) {
        openTool(id.slice("tool:".length) as ToolTab);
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
      } else if (id === "present") {
        setPresenting(true);
      } else if (id === "snapshot-now") {
        try {
          takeSnapshot();
          showToast("Snapshot taken.");
        } catch (error) {
          showToast(`Snapshot failed: ${errorMessage(error)}`);
        }
      } else if (id === "capture-clip") {
        captureSelectionToClipboard();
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
      handleBack,
      jumpToSection,
      lockNow,
      openTool,
      openWordLab,
      requestExport,
      runAnalysis,
      showToast,
      takeSnapshot,
    ],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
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
    setDetailsError(null);
    updateMetadata(mergeMetadata(metadataRef.current, patch), true);
    showToast("Details saved.");
  }, [bpmInput, folderInput, keyInput, showToast, tagsInput, timeSigInput, updateMetadata]);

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

  /* ---------- Render ---------- */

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
        </div>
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
  const wordCount = analysis?.wordCount ?? countWords(bodyText);
  const lineCount =
    analysis?.lineCount ??
    (bodyText === "" ? 0 : bodyText.split("\n").filter((l) => l.trim()).length);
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

  const tabButtonStyle = (active: boolean): React.CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    minHeight: 38,
    padding: "0 12px",
    borderRadius: 999,
    border: `1px solid ${active ? "var(--vp-color-accent, #e8b34b)" : "var(--vp-color-border, #2b2e38)"}`,
    background: active
      ? "var(--vp-color-accent-soft, rgba(232,179,75,.14))"
      : "var(--vp-color-surface-raised, #1f2129)",
    color: active
      ? "var(--vp-color-accent, #e8b34b)"
      : "var(--vp-color-text, #eceef4)",
    font: "inherit",
    fontWeight: 600,
    cursor: "pointer",
    whiteSpace: "nowrap",
  });

  return (
    <main
      className={"vp-screen" + (focusMode ? " vp-canvas--focus" : "")}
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

        <div className="vp-toolbar" role="toolbar" aria-label="Writing tools">
          <button
            type="button"
            className="vp-icon-btn"
            onClick={() => editorRef.current?.undo()}
            aria-label="Undo"
          >
            <UndoIcon />
          </button>
          <button
            type="button"
            className="vp-icon-btn"
            onClick={() => editorRef.current?.redo()}
            aria-label="Redo"
          >
            <RedoIcon />
          </button>
          <button
            type="button"
            className={"vp-icon-btn" + (searchOpen ? " vp-icon-btn--active" : "")}
            onClick={() => setSearchOpen((open) => !open)}
            aria-label="Search and replace"
            aria-expanded={searchOpen}
          >
            <SearchIcon />
          </button>
          <button
            type="button"
            className={"vp-icon-btn" + (focusMode ? " vp-icon-btn--active" : "")}
            onClick={() => setFocusMode((on) => !on)}
            aria-label="Focus mode"
            aria-pressed={focusMode}
          >
            <FocusIcon />
          </button>
          <button
            type="button"
            className="vp-icon-btn"
            onClick={() => {
              captureEditorSelection();
              setPaletteOpen(true);
            }}
            aria-label="Command palette"
          >
            <CommandIcon />
          </button>
          <span className="vp-toolbar__spacer" />
          <button
            type="button"
            className="vp-toolbar__wordlab"
            onClick={openWordLab}
          >
            <WordLabIcon size={19} />
            Word Lab
          </button>
          <button
            type="button"
            className={"vp-icon-btn" + (toolTab ? " vp-icon-btn--active" : "")}
            onClick={openTools}
            aria-label="Open tools"
            aria-expanded={toolTab !== null}
          >
            <ToolsIcon />
          </button>
          <div className="vp-toolbar__export" ref={exportMenuRef}>
            <button
              type="button"
              className="vp-icon-btn"
              onClick={() => setExportMenuOpen((open) => !open)}
              aria-label="Export or import"
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              disabled={exportBusy}
            >
              <ShareIcon />
            </button>
            {exportMenuOpen && (
              <div className="vp-menu" role="menu" aria-label="Export or import">
                {exportFormatsFor(docType).map((info) =>
                  isPrivate && info.format === "json" ? (
                    <span key={info.format} style={{ display: "contents" }}>
                      <button
                        type="button"
                        role="menuitem"
                        className="vp-menu__item"
                        onClick={() => {
                          setExportMenuOpen(false);
                          void runExport("json", "ciphertext");
                        }}
                      >
                        Export JSON ciphertext backup (passphrase required)
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="vp-menu__item"
                        onClick={() => requestExport("json")}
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
                      onClick={() => requestExport(info.format)}
                    >
                      Export {info.label} (.{info.extension})
                      {isPrivate ? " — plaintext…" : ""}
                    </button>
                  ),
                )}
                <div className="vp-menu__divider" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="vp-menu__item"
                  onClick={() => void handleImport()}
                >
                  <ImportIcon size={17} />
                  Import a file…
                </button>
              </div>
            )}
          </div>
        </div>

        {docType === "song" ? (
          <StructureRail
            sections={sections}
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
                    (section.id === railSelectedId ? " vp-chip--selected" : "")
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
          focusMode={focusMode}
          ariaLabel="Document body"
          placeholder={editorPlaceholder(docType)}
        />
      </div>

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
                <span className="vp-stats__value">
                  {wordCount.toLocaleString()}
                </span>
                {pluralize(wordCount, "word")}
              </span>
              <span className="vp-stats__item">
                <span className="vp-stats__value">
                  {lineCount.toLocaleString()}
                </span>
                {lineCount === 1
                  ? lineUnitLabel(docType).replace(/s$/, "")
                  : lineUnitLabel(docType)}
              </span>
              <span className="vp-stats__item">
                <span className="vp-stats__value">{sections.length}</span>
                {pluralize(sections.length, "section")}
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

      {toolTab && (
        <div className="vp-sheet-backdrop" onClick={() => setToolTab(null)}>
          <section
            className="vp-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Writing tools"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="vp-sheet__grab" aria-hidden={true} />
            <header className="vp-sheet__header">
              <h2 className="vp-sheet__title">Tools</h2>
              <span className="vp-sheet__subtitle">
                {DOC_TYPE_LABELS[docType]}
                {isPrivate ? " · private" : ""}
              </span>
              <button
                type="button"
                className="vp-icon-btn"
                onClick={() => setToolTab(null)}
                aria-label="Close tools"
              >
                <CloseIcon />
              </button>
            </header>
            <div
              role="tablist"
              aria-label="Tool"
              style={{
                display: "flex",
                gap: 6,
                overflowX: "auto",
                padding: "0 16px 10px",
              }}
            >
              {availableTabs.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={toolTab === id}
                  style={tabButtonStyle(toolTab === id)}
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

              {toolTab === "perform" && (
                <PerformanceStrip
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
              )}

              {toolTab === "board" && (
                <BoardView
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
                />
              )}

              {toolTab === "entities" && (
                <EntityPanel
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
              )}

              {toolTab === "history" && (
                <HistoryPanel
                  snapshots={snapshots}
                  branches={snapshotBranches}
                  diffSummaries={snapshotDiffs}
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
                    <ScreenplayView script={screenplayScript} />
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
                  <GoalEditor
                    currentWords={wordCount}
                    goalWords={metadata.goalWords ?? null}
                    docType={docType}
                    onGoalChange={handleGoalChange}
                  />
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
                  {isPrivate && (
                    <div
                      style={{
                        borderTop: "1px solid var(--vp-color-border, #2b2e38)",
                        paddingTop: 12,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <p style={{ margin: 0, color: "var(--vp-color-muted, #9ba1b1)" }}>
                        Snapshots, clip capture, and people &amp; places are
                        off for private entries — those stores are plain text
                        on this device.
                      </p>
                      <p style={{ margin: 0 }}>
                        <button
                          type="button"
                          className="vp-btn"
                          onClick={() => void lockNow()}
                        >
                          <LockIcon size={16} /> Lock now
                        </button>
                      </p>
                    </div>
                  )}
                </div>
              )}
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
    </main>
  );
}
