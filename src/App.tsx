import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { LibraryScreen } from "./screens/LibraryScreen";
import { CanvasScreen } from "./screens/CanvasScreen";

/*
 * VersoPad root (lane 3). State-based navigation, no router library:
 * library <-> canvas. Styles are imported once by src/main.tsx
 * (./design/global.css).
 *
 * Responsibilities kept here:
 * - Android hardware back button: canvas flushes its save then returns
 *   to the library; in the library the app exits.
 * - Keyboard-aware height: --app-height tracks visualViewport so the
 *   stats bar stays above the on-screen keyboard.
 */

type Route =
  | { kind: "library" }
  | { kind: "canvas"; documentId: string };

export default function App() {
  const [route, setRoute] = useState<Route>({ kind: "library" });
  const routeRef = useRef<Route>(route);
  const canvasBackRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  const registerCanvasBack = useCallback(
    (handler: (() => Promise<void>) | null) => {
      canvasBackRef.current = handler;
    },
    [],
  );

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

  // Android hardware back button (no-op on web).
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;
    let handle: Awaited<ReturnType<typeof CapacitorApp.addListener>> | undefined;
    CapacitorApp.addListener("backButton", () => {
      if (routeRef.current.kind === "canvas" && canvasBackRef.current) {
        void canvasBackRef.current();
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
        <LibraryScreen
          onOpen={(documentId) => setRoute({ kind: "canvas", documentId })}
        />
      ) : (
        <CanvasScreen
          key={route.documentId}
          documentId={route.documentId}
          onBack={() => setRoute({ kind: "library" })}
          registerBackHandler={registerCanvasBack}
        />
      )}
    </div>
  );
}
