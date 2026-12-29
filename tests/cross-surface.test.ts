// G13 cross-milestone application audit — static/source assertions that
// every improvement pattern actually reaches every surface, plus the
// pure-logic universality contracts (private gates, docType commands,
// export formats, reader lock). Companion matrix + gap list:
// docs/lanes/G13-cross-audit.md.
//
// These are tripwires, not render proofs: they pin that the shared
// tokens/components exist and that no surface silently opts out
// (ungated keyframes, fixed >360px widths, new sub-44px targets, bare
// hardcoded colors). Known gaps are allowlisted explicitly with the
// audit gap id — fixing a gap keeps the suite green, adding a new
// violation fails it. On-device rendering remains Jane's verdict.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildCanvasCommands,
  exportFormatsFor,
  privateGates,
} from "../src/screens/canvasWiring";
import { isReaderLocked } from "../src/reader/model";
import { nextTrapIndex } from "../src/creative/panelUi";
import type { DocumentType } from "../src/contract";

const root = new URL("..", import.meta.url).pathname;
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

function walk(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...walk(rel, exts));
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(rel);
  }
  return out;
}
const cssFiles = walk("src", [".css"]);
const tsxFiles = walk("src", [".tsx"]);
const DOC_TYPES: DocumentType[] = [
  "song", "novel", "poem", "screenplay", "journal", "general",
];

describe("responsive breakpoint system is shared (600/840 + short-height)", () => {
  it("tokens shift sizes at 600/840 and sheet height at max-height 500", () => {
    const tokens = read("src/design/tokens.css");
    expect(tokens).toContain("@media (min-width: 600px)");
    expect(tokens).toContain("@media (min-width: 840px)");
    expect(tokens).toContain("@media (max-height: 500px)");
    // Fluid type + touch target grow with Android font scale (rem).
    expect(tokens).toContain("--vp-touch-target: max(48px, 3rem)");
    expect(tokens).toContain("--vp-pad-target: max(48px, 3rem)");
    expect(tokens).toMatch(/--vp-text-base: clamp\(1rem,/);
  });
  it("global layout rules use the same compact/medium/expanded contract", () => {
    const global = read("src/design/global.css");
    expect(global).toContain("@media (max-width: 599px)");
    expect(global).toContain("@media (min-width: 600px) and (max-width: 839px)");
    expect(global).toContain("@media (min-width: 840px)");
    expect(global).toContain("@media (max-height: 500px)");
  });
  it("reader mirrors the shared breakpoints instead of inventing its own", () => {
    const reader = read("src/reader/reader.css");
    expect(reader).toContain("@media (min-width: 600px)");
    expect(reader).toContain("@media (min-width: 840px)");
    expect(reader).toContain("@media (max-height: 500px)");
  });
});

describe("phone-fit: no fixed width can overflow a 320px phone", () => {
  it("no CSS width/min-width declaration exceeds 360px (max-width caps excluded)", () => {
    const offenders: string[] = [];
    for (const file of cssFiles) {
      if (file.endsWith("tokens.css")) continue; // caps + media queries
      for (const [i, line] of read(file).split("\n").entries()) {
        if (line.includes("@media")) continue;
        for (const m of line.matchAll(/(?<!max-)(?:^|[\s{;])(?:min-)?width\s*:\s*(\d+)px/g)) {
          if (Number(m[1]) > 360) offenders.push(`${file}:${i + 1} ${line.trim()}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
  it("no inline minWidth/width string exceeds 360px in components", () => {
    const offenders: string[] = [];
    for (const file of tsxFiles) {
      for (const [i, line] of read(file).split("\n").entries()) {
        if (line.includes("@media")) continue; // breakpoint, not a box width
        for (const m of line.matchAll(/(?:minWidth|width)\s*:\s*"?(\d+)px/g)) {
          if (Number(m[1]) > 360) offenders.push(`${file}:${i + 1} ${line.trim()}`);
        }
        for (const m of line.matchAll(/minWidth\s*:\s*(\d+)\b/g)) {
          if (Number(m[1]) > 360) offenders.push(`${file}:${i + 1} ${line.trim()}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
  it("shared controls take the 48px touch token", () => {
    const global = read("src/design/global.css");
    for (const cls of [".vp-btn", ".vp-icon-btn", ".vp-input"]) {
      const block = global.slice(global.indexOf(`${cls} {`));
      expect(block.slice(0, 400), cls).toContain("var(--vp-touch-target)");
    }
    expect(read("src/creative/panelUi.tsx")).toContain("TOUCH_TARGET_PX = 48");
  });
  it("no sub-48px inline targets anywhere (identity overhaul closed the 44 cohort)", () => {
    // H2: the CanvasScreen:38 / LibraryScreen:40 allowlist entries
    // were stale (IA fixed the library tabs; canvas inline targets
    // are 44) — removed so any regression fails. The remaining
    // landscape CSS title height (editor.css) is not inline and is
    // its owner's file.
    const offenders: string[] = [];
    for (const file of tsxFiles) {
      for (const m of read(file).matchAll(/minHeight\s*:\s*(\d+)\b/g)) {
        const v = Number(m[1]);
        if (v > 0 && v < 48) offenders.push(`${file} minHeight:${v}`);
      }
    }
    expect(offenders).toEqual([]);
  });
  it("keyboard/safe-area contract reaches shell, sheet, palette, presentation, journal, panels", () => {
    const global = read("src/design/global.css");
    expect(global).toContain("height: var(--app-height, 100dvh)"); // .vp-shell
    expect(global).toContain("env(safe-area-inset-top");
    expect(global).toContain("max-height: var(--vp-sheet-max-height)"); // .vp-sheet
    for (const file of [
      "src/creative/PresentationView.tsx",
      "src/components/JournalHome.tsx",
      "src/reader/reader.css",
      // Palette + panelUi styles migrated to panels.css (lane 7):
      // the safe-area contract lives with the .vp-pad/.vp-pad-overlay
      // classes those components render.
      "src/components/panels.css",
    ]) {
      expect(read(file), file).toContain("safe-area-inset-bottom");
    }
    expect(read("src/components/CommandPalette.tsx")).toContain("vp-pad-overlay");
    expect(read("src/creative/panelUi.tsx")).toContain("vp-pad__btn");
    // No vh-only heights outside the documented screenplay title-page
    // paddings (audit G13-P7; editor.css retired in J2);
    // dvh/--app-height is the shared pattern.
    const vhOffenders: string[] = [];
    for (const file of [...cssFiles, ...tsxFiles]) {
      for (const [i, line] of read(file).split("\n").entries()) {
        if (/(?<!d)\b\d+(?:\.\d+)?vh\b/.test(line) &&
            !["src/screenplay/screenplay.css"].includes(file)) {
          vhOffenders.push(`${file}:${i + 1}`);
        }
      }
    }
    expect(vhOffenders).toEqual([]);
  });
});

describe("animation is reduced-motion gated on every surface", () => {
  it("global kill blocks cover OS preference AND the in-app toggle", () => {
    const global = read("src/design/global.css");
    expect(global).toContain("@media (prefers-reduced-motion: reduce)");
    expect(global).toContain('html[data-vp-motion="reduced"]');
    expect(global).toContain("animation-duration: 0.01ms !important");
    const tokens = read("src/design/tokens.css");
    // Duration tokens zero under both conditions, so token-driven
    // transitions stop even where no keyframe gate exists.
    expect(tokens.match(/--vp-duration-fast: 0ms/g)?.length).toBeGreaterThanOrEqual(2);
  });
  it("every global.css animation declaration sits inside the no-preference gate", () => {
    const global = read("src/design/global.css");
    const gate = global.indexOf("@media (prefers-reduced-motion: no-preference)");
    expect(gate).toBeGreaterThan(0);
    const ungated: string[] = [];
    let offset = 0;
    for (const line of global.split("\n")) {
      if (/^\s*animation:/.test(line) && offset < gate) ungated.push(line.trim());
      offset += line.length + 1;
    }
    expect(ungated).toEqual([]);
  });
  it("every file defining @keyframes also handles reduced motion locally", () => {
    for (const file of [...cssFiles, ...tsxFiles]) {
      const text = read(file);
      if (text.includes("@keyframes")) {
        expect(text, file).toContain("prefers-reduced-motion");
      }
    }
  });
});

describe("look/tokens: surfaces consume shared tokens, not bare colors", () => {
  it("no bare hex/rgba in .tsx outside var() fallbacks (allowlist = audit G13-L1)", () => {
    // SettingsPanel swatches must show each theme's real colors;
    // PerformanceStrip recording state, CommandPalette scrim.
    // (BoardView drag shadow tokenized in J2, allowlist entry retired.)
    const allowed = new Set([
      "src/components/SettingsPanel.tsx",
      "src/components/PerformanceStrip.tsx",
      "src/components/CommandPalette.tsx",
    ]);
    const offenders: string[] = [];
    for (const file of tsxFiles) {
      if (allowed.has(file)) continue;
      const stripped = read(file).replace(
        /var\(--[\w-]+,\s*(?:rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}|[^)]*)\)/g,
        "var()",
      );
      if (/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/.test(stripped)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
  it("themes exist for graphite/paper/contrast and settings apply all attributes", () => {
    const tokens = read("src/design/tokens.css");
    expect(tokens).toContain('[data-vp-theme="paper"]');
    expect(tokens).toContain('[data-vp-theme="contrast"]');
    const settings = read("src/settings.ts");
    for (const attr of [
      "data-vp-theme", "data-vp-motion",
      "data-vp-focus-dimming", "data-vp-rhyme-highlights",
      "--vp-editor-font-size", "--vp-editor-line-height",
    ]) {
      expect(settings, attr).toContain(attr);
    }
    const global = read("src/design/global.css");
    expect(global).toContain('html[data-vp-focus-dimming="off"]');
    expect(global).toContain('html[data-vp-rhyme-highlights="off"]');
    expect(global).toContain('html[data-vp-theme="contrast"] .vp-rhyme');
  });
  it("canvas actually consumes focus/rhyme/reduced-motion settings", () => {
    const canvas = read("src/screens/CanvasScreen.tsx");
    expect(canvas).toContain("settings.focusDimming");
    expect(canvas).toContain("settings.rhymeHighlights");
    expect(canvas).toContain("settings.reducedMotion");
  });
});

describe("private-data guard reaches export/search/sync/reader paths", () => {
  it("privateGates: snapshots/clips/entities never write plaintext, analysis opt-in only", () => {
    expect(privateGates(true, false)).toEqual({
      canAnalyze: false, canSnapshot: false, canCaptureClip: false,
      canEditEntities: false, canShowEntityBadges: false,
    });
    expect(privateGates(true, true).canAnalyze).toBe(true);
    expect(privateGates(true, true).canSnapshot).toBe(false);
    expect(privateGates(false, false).canSnapshot).toBe(true);
  });
  it("canvas export goes through prepareExport; wordlab text withheld when private", () => {
    const canvas = read("src/screens/CanvasScreen.tsx");
    expect(canvas).toContain("prepareExport(");
    expect(canvas).toContain("documentText={isPrivate ? undefined : bodyText}");
    expect(read("src/journal/session.ts")).toContain("export function exportGuard");
  });
  it("sync bundle refuses private plaintext shape; library search never reads private body", () => {
    expect(read("src/sync/bundle.ts")).toContain("metadata.private === true");
    expect(read("src/screens/LibraryScreen.tsx")).toContain(
      'isPrivateSummary(doc) ? "" : full.bodyText',
    );
    expect(read("src/screens/libraryWiring.ts")).toContain("skippedPrivateIds");
  });
  it("reader never unlocks: private without unlocked content is locked", () => {
    const base = { title: "Private entry", docType: "journal" as const };
    expect(isReaderLocked({ ...base, metadata: { private: true }, bodyText: "cipher" })).toBe(true);
    expect(isReaderLocked({
      ...base, metadata: { private: true },
      unlockedContent: { bodyText: "plain" },
    })).toBe(false);
    expect(isReaderLocked({ ...base, metadata: {}, bodyText: "plain" })).toBe(false);
  });
});

describe("docType universality: core tools + exports for all six types", () => {
  it("word lab/flow/board/entities/history/clips/present/pure-focus in every docType", () => {
    for (const docType of DOC_TYPES) {
      const ids = buildCanvasCommands({
        docType, isPrivate: false,
        gates: privateGates(false, false), focusMode: false, sections: [],
      }).map((c) => c.id);
      for (const id of [
        "word-lab", "search", "focus", "pure-focus", "present",
        "tool:flow", "tool:board", "tool:entities",
        "tool:history", "tool:clips", "tool:details",
      ]) {
        expect(ids, `${docType}:${id}`).toContain(id);
      }
    }
  });
  it("specialist tools stay specialist (perform=song/poem, screenplay=screenplay)", () => {
    const idsFor = (docType: DocumentType) =>
      buildCanvasCommands({
        docType, isPrivate: false,
        gates: privateGates(false, false), focusMode: false, sections: [],
      }).map((c) => c.id);
    expect(idsFor("song")).toContain("tool:perform");
    expect(idsFor("poem")).toContain("tool:perform");
    expect(idsFor("novel")).not.toContain("tool:perform");
    expect(idsFor("screenplay")).toContain("tool:screenplay");
    expect(idsFor("song")).not.toContain("tool:screenplay");
  });
  it("private commands omit snapshot/clip capture (omitted, not disabled-leaky)", () => {
    const ids = buildCanvasCommands({
      docType: "journal", isPrivate: true,
      gates: privateGates(true, false), focusMode: false, sections: [],
    }).map((c) => c.id);
    expect(ids).not.toContain("snapshot-now");
    expect(ids).not.toContain("capture-clip");
    expect(ids).toContain("lock-now");
  });
  it("every docType exports txt/markdown/docx/pdf/epub/json; fountain screenplay-only", () => {
    for (const docType of DOC_TYPES) {
      const formats = exportFormatsFor(docType).map((f) => f.format);
      for (const f of ["txt", "markdown", "docx", "pdf", "epub", "json"]) {
        expect(formats, `${docType}:${f}`).toContain(f);
      }
      expect(formats.includes("fountain")).toBe(docType === "screenplay");
    }
  });
});

describe("error honesty copy is present where capability is conditional", () => {
  it("cloud setup-needed + Firebase Blaze honesty; help private no-recovery", () => {
    const sync = read("src/components/SyncPanel.tsx");
    expect(sync).toContain("Setup needed");
    expect(sync).toContain("Blaze");
    expect(read("src/components/HelpPanel.tsx")).toContain("no recovery");
  });
});

describe("accessibility: shared dialog focus trap reaches sheet/dialog surfaces (H2)", () => {
  it("trap math cycles both ways and recovers escaped focus", () => {
    expect(nextTrapIndex(3, 0, false)).toBe(1);
    expect(nextTrapIndex(3, 2, false)).toBe(0); // wrap forward
    expect(nextTrapIndex(3, 0, true)).toBe(2); // wrap backward
    expect(nextTrapIndex(3, 2, true)).toBe(1);
    expect(nextTrapIndex(3, -1, false)).toBe(0); // escaped -> first
    expect(nextTrapIndex(3, -1, true)).toBe(2); // escaped -> last
    expect(nextTrapIndex(1, 0, false)).toBe(0);
    expect(nextTrapIndex(0, -1, false)).toBe(-1);
    expect(nextTrapIndex(Number.NaN, 0, false)).toBe(-1);
  });
  it("panelUi hook: capture-phase Escape/Tab, restore only if focus would be lost", () => {
    const panelUi = read("src/creative/panelUi.tsx");
    expect(panelUi).toContain("export function useDialogFocusTrap");
    expect(panelUi).toContain('window.addEventListener("keydown", onKeyDown, true)');
    expect(panelUi).toContain("event.stopPropagation()");
    expect(panelUi).toContain("focusWouldBeLost");
    // G13-L2: stale faint fallback (3.95:1) retired in this file.
    expect(panelUi).not.toContain("#6d7284");
    expect(panelUi).toContain("var(--vp-color-faint, #868da3)");
  });
  it("Settings/Help/Reader adopt the hook; no duplicate Escape handlers", () => {
    for (const file of [
      "src/components/SettingsPanel.tsx",
      "src/components/HelpPanel.tsx",
      "src/components/ReaderMode.tsx",
    ]) {
      const src = read(file);
      expect(src, file).toContain("useDialogFocusTrap({");
      expect(src, file).not.toContain('event.key === "Escape"');
      expect(src, file).toContain('aria-modal="true"');
    }
    // Reader Escape layering: panel first, exit on next press.
    const reader = read("src/components/ReaderMode.tsx");
    expect(reader).toContain('if (panel !== "none") setPanel("none");');
    expect(reader).toContain("else onExit();");
  });
  it("live regions only where announcements are wanted, not per keystroke", () => {
    // Panel feedback + settings reset announce; stats counts must not.
    expect(read("src/creative/panelUi.tsx")).toContain('aria-live="polite"');
    expect(read("src/components/SettingsPanel.tsx")).toContain('role="status"');
    expect(read("src/components/StatsBar.tsx")).not.toContain("aria-live=");
    expect(read("src/components/StatsBar.tsx")).toContain('role="alert"');
  });
});

describe("J2: focus-trap adoption + editor token hues", () => {
  it("palette + WordLab are trapped modals; no duplicate Escape handlers", () => {
    const palette = read("src/components/CommandPalette.tsx");
    expect(palette).toContain("useDialogFocusTrap({");
    expect(palette).toContain("active: open");
    expect(palette).toContain("initialFocusRef: inputRef");
    expect(palette).toContain('aria-modal="true"');
    expect(palette).not.toContain('case "Escape"');
    // G13-L2: stale faint fallback retired here too; palette styles
    // now live in panels.css on the shared faint token, no fallback hex.
    expect(palette).not.toContain("#6d7284");
    expect(palette).not.toContain("#868da3");
    expect(read("src/components/panels.css")).toContain("var(--vp-pad-ink-faint)");

    const wordLab = read("src/components/WordLab.tsx");
    expect(wordLab).toContain("useDialogFocusTrap({");
    expect(wordLab).toContain("active: open");
    // Close button, not the query input: no unasked keyboard pop.
    expect(wordLab).toContain("initialFocusRef: closeRef");
    expect(wordLab).toContain('aria-modal="true"');
    expect(wordLab).not.toContain('event.key === "Escape"');
  });

  it("board/binder/entity/sync panels expose the opt-in sheet-host trap", () => {
    // None of the four is itself a modal: board/entity render inside
    // the canvas tool sheet, binder/sync inline in the library.
    // Trapping unconditionally would strand keyboard users inline, so
    // adoption is the onRequestClose contract: host supplies it only
    // when sheet-hosting, trap then covers the enclosing aria-modal
    // sheet (header/tabs included), Escape closes that one layer.
    for (const file of [
      "src/components/BoardView.tsx",
      "src/components/BinderPanel.tsx",
      "src/components/EntityPanel.tsx",
      "src/components/SyncPanel.tsx",
    ]) {
      const src = read(file);
      expect(src, file).toContain("useDialogFocusTrap({");
      expect(src, file).toContain("active: onRequestClose !== undefined");
      expect(src, file).toContain("onRequestClose?: () => void");
      expect(src, file).toContain("closest<HTMLElement>('[aria-modal=\"true\"]')");
      expect(src, file).toContain("ref={trapRootRef}");
      // Never an unconditional trap on an inline panel.
      expect(src, file).not.toContain("active: true");
    }
  });

  it("editor section/rhyme hues are theme tokens, not hardcoded islands (G13-L1)", () => {
    const editor = read("src/editor/editor.css");
    const kinds = [
      "verse", "hook", "chorus", "bridge", "intro", "outro", "adlibs",
      "notes", "chapter", "scene", "stanza", "act", "part",
    ];
    for (const kind of kinds) {
      expect(editor, kind).toContain(
        `.vp-section[data-kind="${kind}"] { --vp-section-color: var(--vp-section-${kind},`,
      );
    }
    for (let i = 0; i < 8; i += 1) {
      expect(editor, `rhyme ${i}`).toContain(
        `color-mix(in srgb, var(--vp-rhyme-${i},`,
      );
      expect(editor, `rhyme ${i}`).toContain(
        `box-shadow: inset 0 -2px 0 var(--vp-rhyme-${i},`,
      );
    }
    // No bare hex/rgba/ms outside var() fallbacks; no vh paddings
    // (G13-P7); no stale pre-token fallbacks (G13-L2).
    const stripped = editor.replace(
      /var\(--[\w-]+,\s*(?:rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}|[^)]*)\)/g,
      "var()",
    );
    expect(stripped).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/);
    expect(stripped).not.toMatch(/(?:transition|animation):[^;]*\b\d+ms\b/);
    expect(editor).not.toMatch(/(?<!d)\b\d+(?:\.\d+)?vh\b/);
    for (const stale of ["#b3541e", "#1c1a17", "#8a8175", "#e5534b", "#3a3f4d"]) {
      expect(editor, stale).not.toContain(stale);
    }
    // Landscape title target back to 44px (H2 residual).
    expect(editor).toContain(".vp-canvas__title {\n    min-height: 44px;");
  });

  it("warn + new section tokens exist in every theme with sane contrast", () => {
    const tokens = read("src/design/tokens.css");
    const blocks: Record<string, string> = {};
    for (const [name, selector] of Object.entries({
      graphite: ":root {",
      paper: ':root[data-vp-theme="paper"]',
      contrast: ':root[data-vp-theme="contrast"]',
      paperFallback:
        ':root:not([data-vp-theme="graphite"]):not([data-vp-theme="contrast"])',
    })) {
      const start = tokens.indexOf(selector);
      expect(start, selector).toBeGreaterThanOrEqual(0);
      blocks[name] = tokens.slice(start, tokens.indexOf("\n}", start));
    }
    const newTokens = [
      "--vp-color-warn", "--vp-color-warn-soft",
      "--vp-section-chapter", "--vp-section-scene", "--vp-section-stanza",
      "--vp-section-act", "--vp-section-part",
    ];
    for (const [name, block] of Object.entries(blocks)) {
      for (const token of newTokens) {
        expect(block, `${name} ${token}`).toContain(`${token}:`);
      }
    }
    // EntityPanel's warn-soft styling migrated to panels.css and
    // resolves to the real token with no raw fallback.
    expect(read("src/components/panels.css")).toContain(
      "background: var(--vp-color-warn-soft);",
    );
    expect(read("src/components/EntityPanel.tsx")).not.toContain("rgba(240,163,94");

    const hex = (block: string, token: string) =>
      block.match(new RegExp(`${token}:\\s*(#[0-9a-f]{6})`, "i"))![1];
    const lum = (h: string) => {
      const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
      const lin = c.map((x) =>
        x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    };
    const ratio = (a: string, b: string) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const blend = (fg: string, alpha: number, bg: string) => {
      const f = [1, 3, 5].map((i) => parseInt(fg.slice(i, i + 2), 16));
      const b = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16));
      return `#${f
        .map((x, i) =>
          Math.round(alpha * x + (1 - alpha) * b[i])
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")}`;
    };
    for (const name of ["graphite", "paper", "contrast"]) {
      const block = blocks[name];
      const surface = hex(block, "--vp-color-surface");
      const text = hex(block, "--vp-color-text");
      // Section chip text + warn text on surface.
      for (const token of newTokens.filter((t) => !t.endsWith("soft"))) {
        expect(
          ratio(hex(block, token), surface),
          `${name} ${token} on surface`,
        ).toBeGreaterThanOrEqual(4.5);
      }
      // Warn text on its soft tint over surface (EntityPanel badge).
      const soft = block.match(
        /--vp-color-warn-soft:\s*rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/,
      )!;
      const softHex = `#${[soft[1], soft[2], soft[3]]
        .map((x) => Number(x).toString(16).padStart(2, "0"))
        .join("")}`;
      expect(
        ratio(hex(block, "--vp-color-warn"), blend(softHex, Number(soft[4]), surface)),
        `${name} warn on warn-soft`,
      ).toBeGreaterThanOrEqual(4.5);
      // Editor rhyme tint (26% color-mix) keeps body text readable.
      for (let i = 0; i < 8; i += 1) {
        expect(
          ratio(text, blend(hex(block, `--vp-rhyme-${i}`), 0.26, surface)),
          `${name} text on rhyme-${i} tint`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
