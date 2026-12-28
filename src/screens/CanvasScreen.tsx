import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  PronunciationOverrides,
  SectionInfo,
  SectionKind,
  TextAnalysis,
  VersoDocument,
} from "../contract";
import { loadDocument, saveDocument } from "../native/bridge";
import { VersoEditor, getSections } from "../editor";
import type { VersoEditorHandle } from "../editor";
import { docJsonToText } from "../editor/text";
import { SaveStatus } from "../components/SaveStatus";
import type { SaveState } from "../components/SaveStatus";
import { StatsBar } from "../components/StatsBar";
import { StructureRail } from "../components/StructureRail";
import { WordLab } from "../components/WordLab";
import { SearchReplaceBar } from "../components/SearchReplaceBar";
import { sectionsFromBodyJson } from "../components/sections";
import { analyzeTextM1, listOverridesM1 } from "../components/m1Bridge";
import {
  exportDocument,
  exportFormatLabel,
  importFromFile,
} from "../components/importExport";
import type { ExportFormat } from "../components/importExport";
import { errorMessage, isNotFound } from "../components/format";
import {
  AlertIcon,
  ArrowLeftIcon,
  FocusIcon,
  ImportIcon,
  RedoIcon,
  RefreshIcon,
  SearchIcon,
  ShareIcon,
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
}

type LoadState = "loading" | "ready" | "error";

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
}: CanvasScreenProps) {
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadNonce, setLoadNonce] = useState(0);

  const [title, setTitle] = useState("");
  const [initialBodyJson, setInitialBodyJson] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [showLeavePrompt, setShowLeavePrompt] = useState(false);

  const [analysis, setAnalysis] = useState<TextAnalysis | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [sections, setSections] = useState<SectionInfo[]>([]);

  /* M1 tool state */
  const [strictness, setStrictness] = useState<number>(initialStrictness);
  const [overrides, setOverrides] = useState<PronunciationOverrides>({});
  const [focusMode, setFocusMode] = useState(false);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [wordLabOpen, setWordLabOpen] = useState(false);
  const [wordLabSeed, setWordLabSeed] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Refs mirror the latest editable content so timers, visibility flushes
  // and the hardware back button always save what is actually on screen.
  const titleRef = useRef("");
  const bodyJsonRef = useRef("");
  const bodyTextRef = useRef("");
  const createdAtRef = useRef(0);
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
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const strictnessRef = useRef(strictness);
  const overridesRef = useRef(overrides);
  const toolsOpenRef = useRef(false);

  useEffect(() => {
    strictnessRef.current = strictness;
  }, [strictness]);
  useEffect(() => {
    overridesRef.current = overrides;
  }, [overrides]);
  useEffect(() => {
    toolsOpenRef.current = wordLabOpen || searchOpen || exportMenuOpen;
    if (toolsOpenRef.current) setChromeHidden(false);
  }, [exportMenuOpen, searchOpen, wordLabOpen]);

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

  /* ---------- Analysis (debounced, race-guarded) ---------- */

  const runAnalysis = useCallback(async (text: string) => {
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
  }, []);

  const scheduleAnalysis = useCallback(() => {
    if (analysisTimerRef.current !== null) {
      window.clearTimeout(analysisTimerRef.current);
    }
    analysisTimerRef.current = window.setTimeout(() => {
      analysisTimerRef.current = null;
      void runAnalysis(bodyTextRef.current);
    }, ANALYSIS_DEBOUNCE_MS);
  }, [runAnalysis]);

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

  /* ---------- Autosave (M0 behavior, unchanged) ---------- */

  /**
   * Saves until the on-screen content matches what is stored.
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
      id: documentId,
      title: titleRef.current,
      bodyJson: bodyJsonRef.current,
      bodyText: bodyTextRef.current,
    };
    setSaveStateBoth("saving");

    const promise = (async (): Promise<boolean> => {
      try {
        const saved = await saveDocument(snapshot);
        if (mountedRef.current) {
          setLastSavedAt(saved.updatedAt);
          setSaveError(null);
        }
        const stillCurrent =
          titleRef.current === snapshot.title &&
          bodyJsonRef.current === snapshot.bodyJson &&
          bodyTextRef.current === snapshot.bodyText;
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
  }, [documentId, setSaveStateBoth]);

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

  /* ---------- Load ---------- */

  useEffect(() => {
    let cancelled = false;
    setLoadState("loading");
    setLoadError(null);
    loadDocument(documentId)
      .then((doc) => {
        if (cancelled) return;
        let bodyText = doc.bodyText;
        if (!bodyText && doc.bodyJson) {
          try {
            bodyText = docJsonToText(doc.bodyJson);
          } catch {
            bodyText = "";
          }
        }
        titleRef.current = doc.title;
        bodyJsonRef.current = doc.bodyJson;
        bodyTextRef.current = bodyText;
        createdAtRef.current = doc.createdAt;
        dirtyRef.current = false;
        setTitle(doc.title);
        setInitialBodyJson(doc.bodyJson);
        setSections(readSections(doc.bodyJson));
        setLastSavedAt(doc.updatedAt);
        setSaveError(null);
        setSaveStateBoth("saved");
        setLoadState("ready");
        void runAnalysis(bodyText);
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
  }, [documentId, loadNonce, runAnalysis, setSaveStateBoth]);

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

  const handleTitleChange = useCallback(
    (value: string) => {
      setTitle(value);
      titleRef.current = value;
      scheduleSave();
    },
    [scheduleSave],
  );

  const handleEditorChange = useCallback(
    (bodyJson: string, bodyText: string, nextSections?: SectionInfo[]) => {
      if (bodyJson === bodyJsonRef.current && bodyText === bodyTextRef.current) {
        return;
      }
      bodyJsonRef.current = bodyJson;
      bodyTextRef.current = bodyText;
      setSections(nextSections ?? readSections(bodyJson));
      scheduleSave();
      scheduleAnalysis();
      scheduleChromeHide();
    },
    [scheduleAnalysis, scheduleChromeHide, scheduleSave],
  );

  const rhymeGroups = useMemo<(number | null)[]>(
    () =>
      analysis
        ? analysis.lines.map((line) =>
            line.rhymeGroup >= 0 ? line.rhymeGroup : null,
          )
        : [],
    [analysis],
  );

  /* ---------- M1 tools ---------- */

  const openWordLab = useCallback(() => {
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
  }, [analysis]);

  const currentDocument = useCallback((): VersoDocument => {
    return {
      schemaVersion: 1,
      id: documentId,
      title: titleRef.current,
      bodyJson: bodyJsonRef.current,
      bodyText: bodyTextRef.current,
      createdAt: createdAtRef.current,
      updatedAt: lastSavedAt ?? createdAtRef.current,
    };
  }, [documentId, lastSavedAt]);

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      setExportMenuOpen(false);
      if (exportBusy) return;
      setExportBusy(true);
      try {
        await flushSave();
        const shared = await exportDocument(currentDocument(), format);
        showToast(
          shared
            ? `Shared as ${exportFormatLabel(format)}.`
            : "Sharing was cancelled.",
        );
      } catch (error) {
        showToast(`Export failed: ${errorMessage(error)}`);
      } finally {
        setExportBusy(false);
      }
    },
    [currentDocument, exportBusy, flushSave, showToast],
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

  if (loadState === "error" || initialBodyJson === null) {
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

  const chromeClass = chromeHidden ? " vp-chrome--hidden" : "";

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
          <span className="vp-toolbar__spacer" />
          <button
            type="button"
            className="vp-toolbar__wordlab"
            onClick={openWordLab}
          >
            <WordLabIcon size={19} />
            Word Lab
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
                <button
                  type="button"
                  role="menuitem"
                  className="vp-menu__item"
                  onClick={() => void handleExport("txt")}
                >
                  Export plain text (.txt)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="vp-menu__item"
                  onClick={() => void handleExport("markdown")}
                >
                  Export Markdown (.md)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="vp-menu__item"
                  onClick={() => void handleExport("json")}
                >
                  Export JSON backup (this document)
                </button>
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

        <StructureRail
          sections={sections}
          onJump={(id) => editorRef.current?.scrollToSection(id)}
          onAdd={(kind: SectionKind) => editorRef.current?.addSection(kind)}
          onMove={(id, direction) => editorRef.current?.moveSection(id, direction)}
          onSetKind={(id, kind) => editorRef.current?.setSectionKind(id, kind)}
        />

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

      <div
        className="vp-canvas-editor"
        onPointerDown={showChrome}
        onWheel={showChrome}
        onTouchMove={showChrome}
      >
        <VersoEditor
          key={`${documentId}-${loadNonce}`}
          ref={editorRef}
          initialBodyJson={initialBodyJson}
          onChange={handleEditorChange}
          rhymeGroups={rhymeGroups}
          focusMode={focusMode}
          ariaLabel="Document body"
          placeholder="Write your first line…"
        />
      </div>

      <div
        className={"vp-chrome" + chromeClass}
        onPointerDown={chromeHidden ? showChrome : undefined}
        inert={chromeHidden}
      >
        <StatsBar
          analysis={analysis}
          analysisError={analysisError}
          onRetryAnalysis={() => void runAnalysis(bodyTextRef.current)}
        />
      </div>

      {toast && (
        <div className="vp-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <WordLab
        open={wordLabOpen}
        suggestedWord={wordLabSeed}
        strictness={strictness}
        onStrictnessChange={handleStrictnessChange}
        overrides={overrides}
        onOverridesChange={setOverrides}
        onClose={() => setWordLabOpen(false)}
      />
    </main>
  );
}
