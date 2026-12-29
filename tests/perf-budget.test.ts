// Lane K4: performance/bundle budgets (docs/lanes/K4-perf.md).
//
// Two layers:
// 1. Structural: the lazy boundaries that keep cold start on the
//    library only (canvas, reader, sync, panels, audio, providers)
//    stay dynamic imports, and vite.config.ts does not reintroduce
//    directory manualChunks groups (measured to force whole-feature
//    preloads and to swallow React core into feature-creative).
// 2. Build-output budgets: when dist/index.html exists, the initial
//    load graph it references (entry script + modulepreload +
//    stylesheets) must stay under the measured K4 numbers plus
//    headroom, and heavy lazy chunks / dictionary assets must not
//    appear in it. Skipped when no build output exists — run
//    `npm run build` first for this layer to mean anything; a stale
//    dist failing here is the signal to rebuild, not to raise caps
//    without re-measuring (see K4-perf.md for the before/after).

import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = new URL("..", import.meta.url).pathname;
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

describe("K4 structural lazy boundaries", () => {
  it("App lazy-loads the canvas; cold start is library-only", () => {
    const app = read("src/App.tsx");
    expect(app).toContain('import("./screens/CanvasScreen")');
    expect(app).not.toMatch(
      /import \{ CanvasScreen \} from "\.\/screens\/CanvasScreen"/,
    );
    // Suspense fallback reuses the canvas loading state.
    expect(app).toContain("Opening your document…");
    // Idle preload is a separate import() from the lazy() loader so a
    // failed preload cannot wedge React.lazy's cached promise.
    expect(app).toContain("requestIdleCallback");
    expect(app.match(/import\("\.\/screens\/CanvasScreen"\)/g)).toHaveLength(2);
  });

  it("library keeps reader + sync lazy", () => {
    const screen = read("src/screens/LibraryScreen.tsx");
    expect(screen).toContain('import("../components/ReaderMode")');
    expect(screen).toContain('import("../components/SyncPanel")');
    expect(screen).not.toMatch(
      /import \{ (ReaderMode|SyncPanel) \} from/,
    );
  });

  it("canvas keeps panels, screenplay, reader, and audio lazy", () => {
    const screen = read("src/screens/CanvasScreen.tsx");
    for (const specifier of [
      "../components/PerformanceStrip",
      "../components/BoardView",
      "../components/EntityPanel",
      "../components/HistoryPanel",
      "../screenplay/ScreenplayView",
      "../components/ReaderMode",
      "../audio/takes",
      "../audio/beatStore",
    ]) {
      expect(screen).toContain(`import("${specifier}")`);
    }
  });

  it("sync providers stay behind a dynamic import", () => {
    const panel = read("src/components/SyncPanel.tsx");
    expect(panel).toContain('import("../sync/providers")');
    expect(panel).not.toMatch(/from "\.\.\/sync\/providers"/);
  });

  it("dictionaries are fetched lazily, never bundled or preloaded", () => {
    expect(read("src/wordlab/wordnet.ts")).toContain('"/wordnet.tsv"');
    expect(read("src/wordlab/internal.ts")).toContain('"/cmudict.tsv"');
    const html = read("index.html");
    expect(html).not.toContain("wordnet");
    expect(html).not.toContain("cmudict");
    expect(html).not.toContain("preload");
  });

  it("vite config groups vendor only, no directory feature groups", () => {
    const config = read("vite.config.ts");
    expect(config).toContain("codeSplitting");
    expect(config).toContain("vendor-react");
    expect(config).toContain("vendor-prosemirror");
    expect(config).not.toMatch(/manualChunks\s*:/);
    expect(config).not.toMatch(
      /name:\s*'feature-(screenplay|board|creative|export)'/,
    );
  });
});

// Measured 2026-12-28 (K4, after): initial JS 534,608 B, initial CSS
// 62,959 B, entry chunk 288,672 B. Caps carry ~9-11% headroom for
// ordinary growth; exceeding one means re-measure and justify in
// docs/lanes/K4-perf.md, not a silent bump.
const INITIAL_JS_BUDGET = 580_000;
// Wave 15 reallocation: library sheet moved from a 17.5kB JS string
// to library.css. Initial CSS 72,357 B, entry JS 308,527 B, initial
// JS down overall — total initial bytes decreased; CSS cap +5k only.
const INITIAL_CSS_BUDGET = 75_000;
const ENTRY_JS_BUDGET = 320_000;

const distIndex = join(root, "dist/index.html");
const hasBuild = existsSync(distIndex);

describe.skipIf(!hasBuild)("K4 build-output budgets (dist/)", () => {
  const html = hasBuild ? readFileSync(distIndex, "utf8") : "";
  const refs = [...html.matchAll(/(?:src|href)="\/([^"]+)"/g)].map(
    (match) => match[1],
  );
  const sizeOf = (ref: string) => statSync(join(root, "dist", ref)).size;
  const jsRefs = refs.filter((ref) => ref.endsWith(".js"));
  const cssRefs = refs.filter((ref) => ref.endsWith(".css"));

  it("initial JS stays under budget", () => {
    const total = jsRefs.reduce((sum, ref) => sum + sizeOf(ref), 0);
    expect(total).toBeLessThanOrEqual(INITIAL_JS_BUDGET);
  });

  it("initial CSS stays under budget", () => {
    const total = cssRefs.reduce((sum, ref) => sum + sizeOf(ref), 0);
    expect(total).toBeLessThanOrEqual(INITIAL_CSS_BUDGET);
  });

  it("entry chunk stays under budget", () => {
    const entry = jsRefs.find((ref) => /\/index-[^/]+\.js$/.test(ref));
    expect(entry).toBeDefined();
    expect(sizeOf(entry as string)).toBeLessThanOrEqual(ENTRY_JS_BUDGET);
  });

  it("heavy lazy chunks are not in the initial load graph", () => {
    for (const lazyChunk of [
      "CanvasScreen",
      "vendor-prosemirror",
      "SyncPanel",
      "ReaderMode",
      "PerformanceStrip",
      "providers",
      "BoardView",
      "EntityPanel",
      "HistoryPanel",
      "takes",
      "beatStore",
    ]) {
      expect(
        refs.some((ref) => ref.includes(lazyChunk)),
        `${lazyChunk} must not be preloaded at cold start`,
      ).toBe(false);
    }
    expect(html).not.toContain("wordnet");
    expect(html).not.toContain("cmudict");
  });

  it("React core lives in vendor-react, nowhere else initially", () => {
    const withReactCore = jsRefs.filter((ref) =>
      readFileSync(join(root, "dist", ref), "utf8").includes(
        "react.transitional.element",
      ),
    );
    expect(withReactCore).toHaveLength(1);
    expect(withReactCore[0]).toContain("vendor-react");
  });
});
