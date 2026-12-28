import { useCallback, useEffect, useRef, useState } from "react";
import type { TextAnalysis } from "../contract";
import { analyzeText, loadDocument, saveDocument } from "../native/bridge";
import { VersoEditor } from "../editor/Editor";
import { docJsonToText } from "../editor/text";
import { SaveStatus } from "../components/SaveStatus";
import type { SaveState } from "../components/SaveStatus";
import { StatsBar } from "../components/StatsBar";
import { errorMessage, isNotFound } from "../components/format";
import { AlertIcon, ArrowLeftIcon, RefreshIcon } from "../icons";

const AUTOSAVE_DEBOUNCE_MS = 800;
const ANALYSIS_DEBOUNCE_MS = 400;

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

  // Refs mirror the latest editable content so timers, visibility flushes
  // and the hardware back button always save what is actually on screen.
  const titleRef = useRef("");
  const bodyJsonRef = useRef("");
  const bodyTextRef = useRef("");
  const dirtyRef = useRef(false);
  const saveStateRef = useRef<SaveState>("saved");
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const analysisTimerRef = useRef<number | null>(null);
  const analysisSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      if (analysisTimerRef.current !== null) {
        window.clearTimeout(analysisTimerRef.current);
      }
    };
  }, []);

  const setSaveStateBoth = useCallback((state: SaveState) => {
    saveStateRef.current = state;
    if (mountedRef.current) setSaveState(state);
  }, []);

  /* ---------- Analysis (debounced, race-guarded) ---------- */

  const runAnalysis = useCallback(async (text: string) => {
    const seq = ++analysisSeqRef.current;
    try {
      const result = await analyzeText(text);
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

  /* ---------- Autosave ---------- */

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
          // Edited while saving; the pending debounce (or the flush loop
          // below) will persist the newer content.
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

  // Flush when the app is backgrounded/hidden so an OS kill right after
  // does not lose the last edit.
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
        dirtyRef.current = false;
        setTitle(doc.title);
        setInitialBodyJson(doc.bodyJson);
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

  /* ---------- Navigation ---------- */

  const handleBack = useCallback(async () => {
    const ok = await flushSave();
    if (ok) {
      onBack();
    } else if (mountedRef.current) {
      // Never trap the writer: offer retry or an explicit leave-anyway.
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
    (bodyJson: string, bodyText: string) => {
      if (bodyJson === bodyJsonRef.current && bodyText === bodyTextRef.current) {
        return;
      }
      bodyJsonRef.current = bodyJson;
      bodyTextRef.current = bodyText;
      scheduleSave();
      scheduleAnalysis();
    },
    [scheduleAnalysis, scheduleSave],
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

  return (
    <main className="vp-screen" aria-label="Writing canvas">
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

      <div className="vp-canvas-editor">
        <VersoEditor
          key={`${documentId}-${loadNonce}`}
          initialBodyJson={initialBodyJson}
          onChange={handleEditorChange}
          ariaLabel="Document body"
          placeholder="Write your first line…"
        />
      </div>

      <StatsBar
        analysis={analysis}
        analysisError={analysisError}
        onRetryAnalysis={() => void runAnalysis(bodyTextRef.current)}
      />
    </main>
  );
}
