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

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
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

  // Identity overhaul (docs/BUILD-PAPER-IDENTITY.md §8): ToolsHub is
  // a thin binder shell behind a lazy boundary with an instant
  // skeleton — never a blank fallback, never a static import that
  // drags 19 tabs into the canvas chunk.
  it("canvas lazy-loads ToolsHub with a non-blank skeleton fallback", () => {
    const screen = read("src/screens/CanvasScreen.tsx");
    expect(screen).toContain('import("../components/ToolsHub")');
    expect(screen).not.toMatch(
      /import \{ ToolsHub \} from "\.\.\/components\/ToolsHub"/,
    );
    // §8.1.5: fallback={null} made the tap feel dead, then everything
    // arrived at once. The Suspense boundary wrapping ToolsHub must
    // paint binder chrome / a skeleton page in the tap's frame.
    const hubAt = screen.indexOf("<ToolsHub");
    expect(hubAt).toBeGreaterThanOrEqual(0);
    const boundary = screen.slice(Math.max(0, hubAt - 400), hubAt);
    expect(boundary).toContain("<Suspense");
    expect(boundary).not.toContain("fallback={null}");
    expect(boundary).toMatch(/fallback=\{</);
  });

  it("ToolsHub preloads on intent/idle, not only on tap (§8.2)", () => {
    const screen = read("src/screens/CanvasScreen.tsx");
    const shell = read("src/components/ToolsHub.tsx");
    const dynamicLoads =
      screen.match(/import\("\.\.\/components\/ToolsHub"\)/g)?.length ?? 0;
    const intentPreload =
      /onPointerDown|onFocus|requestIdleCallback/.test(screen) &&
      /preload/i.test(screen + shell);
    // Either a second dynamic import (preload separate from the
    // lazy() loader, same discipline as CanvasScreen in App) or an
    // explicit preload-on-intent hook.
    expect(dynamicLoads >= 2 || intentPreload).toBe(true);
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
      "ToolsHub",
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

// Identity overhaul chunk caps (docs/BUILD-PAPER-IDENTITY.md §8.2):
// the ToolsHub binder shell chunk is ≤60KB gz and no tab chunk is
// >250KB gz without a written exception. The 250KB cap is applied
// to every JS chunk in dist (vendor chunks measure ~65-67KB gz, so
// it binds only feature/tab chunks in practice) — that keeps the
// audit honest whatever the split lanes name their tab chunks.
// Baseline at 4.5.0: ToolsHub chunk 7,519,938 B raw / ~2.25MB gz,
// which is the defect these caps exist to kill; they fail until
// the split lands AND dist is rebuilt. A stale dist failing here
// is the signal to rebuild, not to raise the caps.
const TOOLSHUB_SHELL_GZ_BUDGET = 60_000;
const ANY_CHUNK_GZ_BUDGET = 250_000;

describe.skipIf(!hasBuild)("identity ToolsHub chunk caps (dist/)", () => {
  const assetsDir = join(root, "dist/assets");
  const jsChunks = existsSync(assetsDir)
    ? readdirSync(assetsDir).filter((name) => name.endsWith(".js"))
    : [];
  const gzOf = (name: string) =>
    gzipSync(readFileSync(join(assetsDir, name))).length;

  it("ToolsHub shell chunk stays ≤60KB gz", () => {
    const shellChunks = jsChunks.filter((name) =>
      /^ToolsHub-/.test(name),
    );
    expect(
      shellChunks.length,
      "a ToolsHub shell chunk exists in dist (rebuild if stale)",
    ).toBeGreaterThanOrEqual(1);
    for (const name of shellChunks) {
      expect(gzOf(name), `${name} gz bytes`).toBeLessThanOrEqual(
        TOOLSHUB_SHELL_GZ_BUDGET,
      );
    }
  });

  it("no JS chunk exceeds the 250KB gz tab cap", () => {
    const over = jsChunks
      .map((name) => ({ name, gz: gzOf(name) }))
      .filter(({ gz }) => gz > ANY_CHUNK_GZ_BUDGET);
    expect(
      over,
      `chunks over ${ANY_CHUNK_GZ_BUDGET} gz: ${over
        .map(({ name, gz }) => `${name}=${gz}`)
        .join(", ")}`,
    ).toEqual([]);
  });
});
