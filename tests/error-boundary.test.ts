// Lane L1: error boundary + lazy failure recovery
// (docs/lanes/L1-error-boundary.md). Pure logic (classification,
// sanitization, copy), SSR render of the fallback and of a catching
// boundary, and structural wiring assertions for App.tsx. No DOM
// test environment exists in this repo, so click behavior is covered
// by the boundary's state contract + App structure, not simulated
// events.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ErrorBoundary,
  ErrorFallback,
  classifyError,
  errorCopy,
  sanitizeErrorDetail,
} from "../src/components/ErrorBoundary";

const root = new URL("..", import.meta.url).pathname;
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

describe("classifyError", () => {
  it("recognizes lazy chunk-load failures across engines", () => {
    for (const message of [
      "Loading chunk 42 failed.",
      "ChunkLoadError: Loading chunk canvas failed",
      "Failed to fetch dynamically imported module: https://x/y.js",
      "error loading dynamically imported module",
      "Importing a module script failed.",
    ]) {
      expect(classifyError(new Error(message))).toBe("chunk-load");
    }
    const named = new Error("boom");
    named.name = "ChunkLoadError";
    expect(classifyError(named)).toBe("chunk-load");
  });

  it("treats ordinary throws and non-Errors as render failures", () => {
    expect(classifyError(new TypeError("x is not a function"))).toBe(
      "render",
    );
    expect(classifyError("plain string")).toBe("render");
    expect(classifyError(null)).toBe("render");
    expect(classifyError(undefined)).toBe("render");
    expect(classifyError({ message: "Loading chunk" })).toBe("render");
  });
});

describe("sanitizeErrorDetail", () => {
  it("strips quoted private content, URLs, paths, and tokens", () => {
    const detail = sanitizeErrorDetail(
      new Error(
        'Failed to save "My secret diary entry" at https://example.com/a?b=1 ' +
          "from /data/user/0/app/files/doc.json token abcdefghijklmnopqrstuvwxyz0123456789",
      ),
    );
    expect(detail).not.toContain("secret diary");
    expect(detail).not.toContain("example.com");
    expect(detail).not.toContain("/data/user");
    expect(detail).not.toContain("abcdefghijklmnopqrstuvwxyz");
    expect(detail).toContain("Error:");
  });

  it("keeps only the first line and caps length", () => {
    const detail = sanitizeErrorDetail(
      new Error(`first line\nsecond line with private writing ${"x ".repeat(300)}`),
    );
    expect(detail).not.toContain("second line");
    expect(detail).not.toContain("private writing");
    expect(detail.length).toBeLessThanOrEqual(260);
  });

  it("handles non-Errors and odd names without leaking them", () => {
    expect(sanitizeErrorDetail("my diary text")).toBe("Unknown error");
    expect(sanitizeErrorDetail(null)).toBe("Unknown error");
    const odd = new Error("boom");
    odd.name = "Weird Name With Spaces";
    expect(sanitizeErrorDetail(odd)).toBe("Error: boom");
    expect(sanitizeErrorDetail(new TypeError(""))).toBe("TypeError");
  });
});

describe("errorCopy", () => {
  it("is honest about autosave for every surface and kind", () => {
    for (const context of ["library", "canvas", "panel"] as const) {
      for (const kind of ["chunk-load", "render"] as const) {
        const copy = errorCopy(kind, context);
        expect(copy.title.length).toBeGreaterThan(0);
        // Never promises unsaved keystrokes survived; does promise
        // nothing was deleted/overwritten and autosave is intact.
        expect(copy.body).toContain("didn't delete or overwrite");
        expect(copy.body).toContain("autosaved is still saved");
        expect(copy.body).toContain("may not be");
      }
    }
  });

  it("names the surface and the load failure plainly", () => {
    expect(errorCopy("chunk-load", "canvas").title).toContain("couldn't open");
    expect(errorCopy("chunk-load", "library").body).toContain(
      "failed to load",
    );
    expect(errorCopy("render", "canvas").body).toContain(
      "go back to your library",
    );
  });
});

describe("ErrorFallback SSR", () => {
  it("renders title, both actions, and collapsed sanitized detail", () => {
    const html = renderToString(
      createElement(ErrorFallback, {
        error: new Error('Loading chunk failed for "Private Title"'),
        context: "canvas",
        onRetry: () => {},
        onBack: () => {},
      }),
    );
    expect(html).toContain("This document couldn&#x27;t open");
    expect(html).toContain("Try again");
    expect(html).toContain("Back to library");
    expect(html).toContain("Technical detail");
    // Collapsed by default and free of the quoted private text.
    expect(html).not.toContain("<details open");
    expect(html).not.toContain("Private Title");
    expect(html).toContain('role="alert"');
  });

  it("omits Back when no onBack is given (library root)", () => {
    const html = renderToString(
      createElement(ErrorFallback, {
        error: new Error("boom"),
        context: "library",
        onRetry: () => {},
      }),
    );
    expect(html).toContain("Try again");
    expect(html).not.toContain("Back to library");
  });
});

describe("ErrorBoundary", () => {
  it("derives error state from a throw", () => {
    const error = new Error("boom");
    expect(ErrorBoundary.getDerivedStateFromError(error)).toEqual({
      error,
      hasError: true,
    });
  });

  it("renders children when nothing throws", () => {
    const html = renderToString(
      createElement(ErrorBoundary, {
        context: "panel",
        children: createElement("p", null, "healthy"),
      }),
    );
    expect(html).toContain("healthy");
  });

  it("shows the fallback once an error is caught", () => {
    // React's legacy renderToString propagates render throws instead
    // of engaging error boundaries (client rendering — the APK —
    // catches them), so drive the caught state directly and SSR the
    // element render() selects.
    const boundary = new ErrorBoundary({
      context: "canvas",
      onBack: () => {},
      children: createElement("p", null, "never shown"),
    });
    boundary.state = ErrorBoundary.getDerivedStateFromError(
      new Error("render exploded"),
    );
    const html = renderToString(
      boundary.render() as ReturnType<typeof createElement>,
    );
    expect(html).toContain("This document hit a problem");
    expect(html).toContain("Try again");
    expect(html).toContain("Back to library");
    expect(html).not.toContain("never shown");
  });
});

describe("App wiring (structural)", () => {
  const app = read("src/App.tsx");

  it("wraps both routes in boundaries with working recovery actions", () => {
    expect(app).toContain('context="library"');
    expect(app).toContain('context="canvas"');
    // Retry remounts: library by key, canvas by attempt + key.
    expect(app).toContain("setLibraryAttempt");
    expect(app).toContain("setCanvasAttempt");
    expect(app).toContain("key={libraryAttempt}");
    // Back to library from the canvas boundary.
    expect(app).toMatch(/onBack=\{\(\) => \{\s*canvasBackRef\.current = null;\s*setRoute\(\{ kind: "library" \}\);/);
  });

  it("recreates the lazy canvas per attempt so chunk retry re-requests", () => {
    // lazy() lives in a useMemo keyed by the attempt counter, not at
    // module scope where its rejected promise would be cached.
    expect(app).toMatch(/useMemo\(\s*\(\) =>\s*lazy\(/);
    expect(app).toContain("[canvasAttempt]");
    // Exactly the lazy loader + the separate idle preload import()
    // (perf-budget.test.ts pins this count too).
    expect(app.match(/import\("\.\/screens\/CanvasScreen"\)/g)).toHaveLength(2);
  });

  it("clears stale back handlers on catch and never touches storage", () => {
    expect(app).toContain("libraryBackRef.current = null");
    expect(app).toContain("canvasBackRef.current = null");
    const boundary = read("src/components/ErrorBoundary.tsx");
    for (const source of [app, boundary]) {
      expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB/);
    }
    // Boundary itself performs no persistence/autosave calls at all.
    expect(boundary).not.toMatch(/fetch\(|saveDocument|lockAll/);
  });
});
