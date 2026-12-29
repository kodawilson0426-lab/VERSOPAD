// Identity overhaul lane 8: tool-open latency budgets
// (docs/BUILD-PAPER-IDENTITY.md §8.2-§8.3, §9.6).
//
// §8.3 budgets are p95 on a warm mid-range Android at 412px; vitest
// on a desktop cannot measure that, and this file does not pretend
// to. What it CAN hold in CI is every structural prerequisite that
// makes those budgets achievable, plus one deterministic proxy:
//
//   shell paint ≤50ms        -> thin shell source + ≤60KB gz chunk
//                               (chunk cap in perf-budget.test.ts)
//                               + non-blank skeleton fallback
//   meaningful content ≤100ms -> mount active tab only, per-tab /
//                               per-act dynamic import, preload on
//                               intent, no analysis engines in shell
//   tab switch visited <50ms  -> visited-set keep-alive (mounted
//                               once, hidden after), memoised tabs
//   tab switch unvisited ≤100ms -> preload-on-intent (pointerdown /
//                               focus / idle), dynamic import split
//   no long task >50ms on open -> shell byte proxy below + mount
//                               count of exactly one tab on open
//
// Device p95 verification is Jane's lag check in
// docs/TEST-NOTES-IDENTITY.md. Failures here before the ToolsHub
// split lane lands are the 4.5.0 baseline (55,298-line file, all
// 19 tabs mounted hidden, fallback={null}), recorded on purpose:
// §10/W1 says budget tests may fail on the old ToolsHub as baseline.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = new URL("..", import.meta.url).pathname;
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

/** Recursively collect source text under a dir, "" if it is absent. */
function readTree(rel: string): string {
  const dir = join(root, rel);
  if (!existsSync(dir)) return "";
  let out = "";
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const child = join(rel, entry.name);
    if (entry.isDirectory()) out += readTree(child);
    else if (/\.(tsx?|css)$/.test(entry.name)) out += `\n${read(child)}`;
  }
  return out;
}

const shellSource = read("src/components/ToolsHub.tsx");
// The split may home tab code in src/toolshub/* (§10/W2); audit the
// union so the checks survive whichever layout the split lane picks.
const hubSource =
  shellSource +
  readTree("src/toolshub") +
  readTree("src/components/toolsHub");
const canvasSource = read("src/screens/CanvasScreen.tsx");

// The 19 tabs of §3.2. Capability preserved (§9.8): the split must
// not lose a tab to pay for speed.
const TAB_IDS = [
  "words", "layers", "genre", "journal",
  "forms", "story", "scene", "tension", "rhetoric", "continuity",
  "depth", "rhyme", "flow", "harmony", "rehearsal", "knowledge",
  "goals", "themes", "shortcuts",
] as const;

describe("tool-open: mount active tab only (§8.2)", () => {
  it("all 19 tabs survive the split", () => {
    for (const id of TAB_IDS) {
      expect(hubSource.includes(`"${id}"`), `tab "${id}" still exists`).toBe(true);
    }
  });

  it("unvisited tabs are not mounted hidden (the 4.5.0 defect)", () => {
    // 4.5.0 renders every tab panel and toggles `hidden`, so first
    // paint pays for ~125 sections. Any hidden-toggle over the tab
    // set is that defect, whatever the variable is named.
    expect(hubSource).not.toMatch(
      /hidden=\{(tab|activeTab|active|currentTab) !==/,
    );
  });

  it("visited tabs stay mounted for instant return (visited-set)", () => {
    expect(hubSource).toMatch(/visited/i);
    // Mount gate is membership in the visited set (or active-or-
    // visited), not unconditional render of the whole tab list.
    expect(hubSource).toMatch(
      /visited\.(has|includes)|visitedTabs|mountedTabs|keepAlive/i,
    );
  });

  it("tabs load behind dynamic imports, grouped at coarsest by act", () => {
    // §8.2: per-tab dynamic import; small tabs may group by act, so
    // the floor is the five acts (Write/Shape/Sound-out/Knowledge/
    // Keep), not 19. Static imports of every tab into the shell
    // would re-create the 7.2MB chunk behind a new file layout.
    const dynamicLoads = hubSource.match(/\bimport\s*\(/g)?.length ?? 0;
    const lazyLoads = hubSource.match(/\blazy\s*\(/g)?.length ?? 0;
    expect(
      Math.max(dynamicLoads, lazyLoads),
      "dynamic/lazy tab loaders in shell + toolsHub tree",
    ).toBeGreaterThanOrEqual(5);
  });

  it("shell is thin: ToolsHub.tsx is a binder, not the whole hub", () => {
    const lines = shellSource.split("\n").length;
    expect(lines, `ToolsHub.tsx lines (4.5.0 baseline: 55,298)`).toBeLessThanOrEqual(
      4_000,
    );
  });

  it("shell statically imports no analysis engines", () => {
    // Analysis recomputing on open was root cause §8.1.3; the shell
    // must not drag engine/wordlab/story/music/creative analysis
    // modules into its chunk. Type-only imports are erased and
    // allowed; creative/panelUi is a UI helper (focus trap), not
    // an analysis engine.
    const engineImports = shellSource
      .split("\n")
      .filter(
        (line) =>
          /from "\.\.\/(engine|wordlab|story|music|creative)\//.test(line) &&
          !line.includes("../creative/panelUi") &&
          !/^\s*import type\b/.test(line),
      );
    expect(engineImports).toEqual([]);
  });

  it("tab sections are memoised against parent re-renders (§8.1.6)", () => {
    expect(hubSource).toMatch(/\bmemo\s*\(|React\.memo/);
  });
});

describe("tool-open: instant shell + preload (§8.2)", () => {
  it("opening paints a skeleton, never a blank fallback", () => {
    const hubAt = canvasSource.indexOf("<ToolsHub");
    expect(hubAt).toBeGreaterThanOrEqual(0);
    const boundary = canvasSource.slice(Math.max(0, hubAt - 400), hubAt);
    expect(boundary).not.toContain("fallback={null}");
    expect(
      /skeleton/i.test(boundary + hubSource) ||
        /aria-busy/.test(boundary),
      "skeleton page / aria-busy shell on open",
    ).toBe(true);
  });

  it("tab chunks preload on intent (pointerdown/focus) or idle", () => {
    const intentSurface = canvasSource + hubSource;
    expect(intentSurface).toMatch(/onPointerDown|onFocus/);
    expect(intentSurface).toMatch(/preload/i);
  });

  it("binder acts group the tabs (Write/Shape/Sound-out/Knowledge/Keep)", () => {
    for (const act of ["Write", "Shape", "Sound-out", "Knowledge", "Keep"]) {
      expect(hubSource.includes(act), `act "${act}"`).toBe(true);
    }
  });
});

// Deterministic parse-cost proxy for the ≤50ms shell-paint /
// no-long-task budgets: raw shell chunk bytes. Wall-clock parse
// timing in CI was measured and rejected as a gate — the same
// 214KB CanvasScreen chunk parsed in 22-181ms across runs on a
// loaded VM, so a ms cap would flake on good code and pass bad
// code on a quiet machine. Bytes are the honest tripwire (the
// ≤60KB gz cap lives in perf-budget.test.ts); device p95 is
// Jane's lag check in docs/TEST-NOTES-IDENTITY.md.
const assetsDir = join(root, "dist/assets");
const shellChunk = existsSync(assetsDir)
  ? readdirSync(assetsDir).find((name) => /^ToolsHub-.*\.js$/.test(name))
  : undefined;

describe.skipIf(!shellChunk)("tool-open: shell parse-cost proxy (dist/)", () => {
  it("ToolsHub shell chunk raw size ≤250KB (4.5.0: 7.5MB)", () => {
    const bytes = readFileSync(join(assetsDir, shellChunk as string)).length;
    expect(bytes, `${shellChunk} raw bytes`).toBeLessThanOrEqual(250_000);
  });
});
