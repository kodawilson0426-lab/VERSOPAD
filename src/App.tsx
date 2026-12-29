import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { LibraryScreen } from "./screens/LibraryScreen";
import { ErrorBoundary } from "./components/ErrorBoundary";
// Cold start always lands on the library, so the canvas (editor,
// ProseMirror, Word Lab, board/screenplay logic — the majority of the
// JS) is a lazy chunk instead of entry weight parsed before first
// paint (lane K4; measured in docs/lanes/K4-perf.md). It is preloaded
// on idle below so opening a document normally never waits on it; the
// Suspense fallback reuses the canvas's own loading state verbatim.
// The lazy component is created per attempt inside App (lane L1):
// React.lazy caches a rejected loader, so the error boundary's
// "Try again" must hand it a fresh lazy() or the same chunk failure
// rethrows forever.
import { PrivateDocumentSession } from "./journal/session";
import {
  applySettings,
  getSharedSettingsStore,
  useVersoSettings,
} from "./settings";

/*
 * VersoPad root (lane 3). State-based navigation, no router library:
 * library <-> canvas. Styles are imported once by src/main.tsx
 * (./design/global.css).
 *
 * Responsibilities kept here:
 * - One PrivateDocumentSession for the whole app (WIRING.md contract
 *   1), passed to both screens; every private document locks when the
 *   app is backgrounded (visibilitychange hidden + Capacitor
 *   appStateChange inactive). The session's idle auto-lock composes.
 * - Settings (lane IA, gap G-S1): the shared store is applied to
 *   <html> on every change and re-applied when the OS color scheme or
 *   reduced-motion preference changes (theme "system" and effective
 *   motion follow the OS live). main.tsx applies once before first
 *   paint so there is no theme flash.
 * - Android hardware back button: canvas flushes its save then returns
 *   to the library; in the library an open reader/settings/help/
 *   palette closes first (LibraryScreen registers that handler) and
 *   the app exits only when nothing is open.
 * - Error boundaries (lane L1): one per route. The canvas boundary
 *   also catches the lazy Reader/panels inside the canvas, and the
 *   library boundary catches its lazy Reader/Sync panel, because
 *   those screens' files are outside this lane — a panel failure
 *   therefore replaces its whole route (honest copy, Retry remounts,
 *   Back to library from the canvas) instead of blanking the app.
 *   On catch, the route's back handler is cleared: the crashed tree
 *   must not be asked to flush/close, autosave state is left exactly
 *   as it was, and hardware back falls through to library (canvas)
 *   or exit (library) instead of being trapped by a stale handler.
 * - Keyboard-aware height: --app-height tracks visualViewport so the
 *   stats bar stays above the on-screen keyboard.
 */

type Route =
  | { kind: "library" }
  | { kind: "canvas"; documentId: string };

export default function App() {
  const [route, setRoute] = useState<Route>({ kind: "library" });
  // Remount counters for error-boundary Retry (lane L1). Bumping the
  // canvas attempt recreates the lazy() component below, which is
  // what makes retrying a failed chunk load actually re-request it;
  // bumping the library attempt remounts the (static) library.
  const [canvasAttempt, setCanvasAttempt] = useState(0);
  const [libraryAttempt, setLibraryAttempt] = useState(0);
  const CanvasScreen = useMemo(
    () =>
      lazy(() =>
        import("./screens/CanvasScreen").then((m) => ({
          default: m.CanvasScreen,
        })),
      ),
    // Recreated only when Retry bumps the attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canvasAttempt],
  );
  const routeRef = useRef<Route>(route);
  const canvasBackRef = useRef<(() => Promise<void>) | null>(null);
  // Library overlay back handler: returns true when it closed an
  // overlay (reader/settings/help/palette) and consumed the press.
  const libraryBackRef = useRef<(() => boolean) | null>(null);
  const settingsStore = getSharedSettingsStore();
  const settings = useVersoSettings(settingsStore);
  // Exactly one session per app lifetime; plaintext/passphrases live
  // only inside it, in memory, while a private document is unlocked.
  const privateSessionRef = useRef<PrivateDocumentSession | null>(null);
  if (privateSessionRef.current === null) {
    privateSessionRef.current = new PrivateDocumentSession();
  }
  const privateSession = privateSessionRef.current;

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  const registerCanvasBack = useCallback(
    (handler: (() => Promise<void>) | null) => {
      canvasBackRef.current = handler;
    },
    [],
  );

  const registerLibraryBack = useCallback(
    (handler: (() => boolean) | null) => {
      libraryBackRef.current = handler;
    },
    [],
  );

  // Keep <html> settings attributes in sync with the store.
  useEffect(() => {
    applySettings(settings);
  }, [settings]);

  // OS scheme/motion changes re-apply with the current settings so
  // theme "system" and effective reduced motion track the OS live.
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const queries = [
      window.matchMedia("(prefers-color-scheme: light)"),
      window.matchMedia("(prefers-reduced-motion: reduce)"),
    ];
    const onChange = () => applySettings(settingsStore.get());
    for (const query of queries) {
      query.addEventListener?.("change", onChange);
    }
    return () => {
      for (const query of queries) {
        query.removeEventListener?.("change", onChange);
      }
    };
  }, [settingsStore]);

  // Lock every private document when the app leaves the foreground.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        privateSession.lockAll();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    let cancelled = false;
    let handle: Awaited<ReturnType<typeof CapacitorApp.addListener>> | undefined;
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) privateSession.lockAll();
      })
        .then((listener) => {
          if (cancelled) {
            void listener.remove();
          } else {
            handle = listener;
          }
        })
        .catch(() => {
          // App plugin unavailable; visibilitychange still locks.
        });
    }
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void handle?.remove();
    };
  }, [privateSession]);

  // Keyboard-aware layout height.
  useEffect(() => {
    const viewport = window.visualViewport;
    const update = () => {
      const height = viewport ? viewport.height : window.innerHeight;
      document.documentElement.style.setProperty("--app-height", `${height}px`);
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  // Preload the canvas chunk once the library has painted and the
  // main thread is idle, so the first document open is instant
  // without taxing cold start. Separate import() from the lazy()
  // loader above: a failed preload is swallowed here and the lazy
  // loader still gets its own fresh attempt on open (React.lazy
  // caches a rejected loader promise, so sharing one would wedge
  // the canvas for the session).
  useEffect(() => {
    const preload = () => {
      void import("./screens/CanvasScreen").catch(() => {
        // Offline/dev hiccup; opening a document retries via lazy().
      });
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preload, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(preload, 1500);
    return () => window.clearTimeout(id);
  }, []);

  // Android hardware back button (no-op on web).
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;
    let handle: Awaited<ReturnType<typeof CapacitorApp.addListener>> | undefined;
    CapacitorApp.addListener("backButton", () => {
      if (routeRef.current.kind === "canvas" && canvasBackRef.current) {
        void canvasBackRef.current();
      } else if (routeRef.current.kind === "canvas") {
        // Canvas chunk still loading, mounted but not yet registered,
        // or crashed into the error boundary (handler cleared on
        // catch): do not ask that tree to flush — autosave state is
        // untouched — back returns to the library instead of exiting.
        setRoute({ kind: "library" });
      } else if (
        routeRef.current.kind === "library" &&
        libraryBackRef.current?.()
      ) {
        // An overlay (reader/settings/help/palette) closed; stay.
      } else {
        void CapacitorApp.exitApp();
      }
    })
      .then((listener) => {
        if (cancelled) {
          void listener.remove();
        } else {
          handle = listener;
        }
      })
      .catch(() => {
        // Back-button plugin unavailable; in-app back still works.
      });
    return () => {
      cancelled = true;
      void handle?.remove();
    };
  }, []);

  return (
    <div className="vp-shell">
      {route.kind === "library" ? (
        <ErrorBoundary
          context="library"
          onError={() => {
            // Crashed tree must not consume hardware back via a
            // stale overlay handler; back then exits from the root.
            libraryBackRef.current = null;
          }}
          onRetry={() => setLibraryAttempt((attempt) => attempt + 1)}
        >
          <LibraryScreen
            key={libraryAttempt}
            onOpen={(documentId) => setRoute({ kind: "canvas", documentId })}
            privateSession={privateSession}
            registerBackHandler={registerLibraryBack}
          />
        </ErrorBoundary>
      ) : (
        <ErrorBoundary
          context="canvas"
          resetKey={route.documentId}
          onError={() => {
            // Never ask a crashed canvas to flush; autosave state
            // stays exactly as it was and hardware back returns to
            // the library (see back handler above).
            canvasBackRef.current = null;
          }}
          onRetry={() => setCanvasAttempt((attempt) => attempt + 1)}
          onBack={() => {
            canvasBackRef.current = null;
            setRoute({ kind: "library" });
          }}
        >
          <Suspense
            fallback={
              <main className="vp-screen" aria-label="Writing canvas">
                <div className="vp-state" aria-busy="true">
                  <span className="vp-spinner" aria-hidden={true} />
                  <p className="vp-state__body">Opening your document…</p>
                </div>
              </main>
            }
          >
            <CanvasScreen
              key={`${route.documentId}:${canvasAttempt}`}
              documentId={route.documentId}
              onBack={() => setRoute({ kind: "library" })}
              registerBackHandler={registerCanvasBack}
              privateSession={privateSession}
            />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}
