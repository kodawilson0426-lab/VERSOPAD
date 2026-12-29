// Wave 4 lane 8: accessibility audit suite — static source scan of
// src CSS/TSX against Jane's readability standard (src/design/
// readability.ts: touch targets >= 48dp, secondary text >= 12px,
// contrast >= 4.5:1, no mystery icon-only controls).
//
// What this is: a ratchet, not a renderer. It parses the shipped
// CSS (cascade-lite: same file + media context + selector + property,
// last declaration wins — enough to honour the later readability
// override blocks in flow.css/global.css) and TSX inline styles, and
// pins every current sub-standard finding in a documented allowlist.
// A NEW violation fails; a FIXED violation also fails until its
// allowlist entry is removed, so the lists can only shrink honestly.
//
// What this is not: layout proof. Padding, flex growth, label
// wrapping, and font-scale behaviour can make a real target bigger
// (or smaller) than its declared size; only Jane's device verdict
// proves rendering. Known limits, stated plainly:
//   - `em` font sizes resolve against the 18px editor/reader base
//     (--vp-editor-font-size 1.125rem), the only places sub-1em
//     sizes occur; a user-shrunk editor font can still dip a chip
//     under 12px, which is why the narrow-chip fix uses a rem floor.
//   - Dynamic button children ({label}) are assumed to render text;
//     an icon passed through a variable would slip the heuristic.
//   - Sizes in %, vw, calc(), or behind unknown var()s are skipped
//     by the resolver (counted in the inventory test, never passed
//     off as audited).

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  READABILITY_STANDARD,
  THEME_NAMES,
  auditThemeContrast,
  contrastRatio,
  parseColor,
} from "../src/design/readability";
import type { ThemeName } from "../src/design/readability";

const SRC = new URL("../src/", import.meta.url).pathname;
const MIN_TOUCH = READABILITY_STANDARD.minTouchTargetDp; // 48
const MIN_FONT = READABILITY_STANDARD.minSecondaryTextPx; // 12
const ROOT_PX = 16;
const EM_BASE_PX = 18; // --vp-editor-font-size: 1.125rem

function walk(dir: string, prefix = "src"): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) out.push(...walk(join(dir, entry.name), rel));
    else if (/\.(css|tsx|ts)$/.test(entry.name)) out.push(rel);
  }
  return out.sort();
}
const ALL_FILES = walk(SRC);
const CSS_FILES = ALL_FILES.filter((f) => f.endsWith(".css"));
const TSX_FILES = ALL_FILES.filter((f) => f.endsWith(".tsx"));
const source = (rel: string): string =>
  readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
const stripComments = (text: string): string =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/[^\n]*/g, (m, p1: string) => p1 + " ".repeat(m.length - p1.length));

/* ------------------------------------------------------------------ */
/* CSS parsing (cascade-lite)                                          */
/* ------------------------------------------------------------------ */

interface CssDecl {
  file: string;
  context: string; // enclosing @media/@supports preludes, "" at top
  selector: string;
  prop: string;
  value: string;
  line: number;
}

function splitTopLevel(text: string, sep: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (ch === sep && depth === 0) {
      parts.push(current);
      current = "";
    } else current += ch;
  }
  parts.push(current);
  return parts;
}

function parseCss(file: string, raw: string): CssDecl[] {
  const css = stripComments(raw);
  const decls: CssDecl[] = [];
  const lineAt = (index: number): number =>
    css.slice(0, index).split("\n").length;

  const parseBlock = (start: number, end: number, context: string): void => {
    let i = start;
    while (i < end) {
      // Read a prelude up to '{' or ';' at this level.
      let j = i;
      while (j < end && css[j] !== "{" && css[j] !== ";" && css[j] !== "}") j += 1;
      const prelude = css.slice(i, j).replace(/\s+/g, " ").trim();
      if (j >= end || css[j] === "}") return;
      if (css[j] === ";") {
        i = j + 1;
        continue;
      }
      // Find the matching close brace.
      let depth = 1;
      let k = j + 1;
      while (k < end && depth > 0) {
        if (css[k] === "{") depth += 1;
        if (css[k] === "}") depth -= 1;
        k += 1;
      }
      const bodyStart = j + 1;
      const bodyEnd = k - 1;
      if (/^@(media|supports|layer)\b/.test(prelude)) {
        parseBlock(bodyStart, bodyEnd, context ? `${context} & ${prelude}` : prelude);
      } else if (prelude.startsWith("@")) {
        // @keyframes/@font-face/@property: not element styles.
      } else if (prelude) {
        for (const selector of splitTopLevel(prelude, ",")) {
          const sel = selector.replace(/\s+/g, " ").trim();
          if (!sel) continue;
          for (const chunk of splitTopLevel(css.slice(bodyStart, bodyEnd), ";")) {
            const colon = chunk.indexOf(":");
            if (colon < 0) continue;
            const prop = chunk.slice(0, colon).trim().toLowerCase();
            const value = chunk.slice(colon + 1).trim();
            if (prop && value) {
              decls.push({ file, context, selector: sel, prop, value, line: lineAt(bodyStart) });
            }
          }
        }
      }
      i = k;
    }
  };
  parseBlock(0, css.length, "");
  return decls;
}

/**
 * Last declaration wins per file+context+selector+property. A later
 * base-context rule also shadows an earlier media-context rule for
 * the same selector+property at equal specificity (flow.css's
 * readability block does exactly this to its compact-height rule),
 * so shadowed media declarations are dropped, not double-counted.
 */
function effectiveDecls(decls: CssDecl[]): CssDecl[] {
  const byKey = new Map<string, { decl: CssDecl; order: number }>();
  decls.forEach((d, order) => {
    byKey.set(`${d.file}|${d.context}|${d.selector}|${d.prop}`, { decl: d, order });
  });
  const kept = [...byKey.values()];
  return kept
    .filter(
      ({ decl, order }) =>
        decl.context === "" ||
        !kept.some(
          (other) =>
            other.order > order &&
            other.decl.context === "" &&
            other.decl.file === decl.file &&
            other.decl.selector === decl.selector &&
            other.decl.prop === decl.prop,
        ),
    )
    .map(({ decl }) => decl);
}

const ALL_CSS_DECLS = effectiveDecls(
  CSS_FILES.flatMap((f) => parseCss(f, source(f))),
);

/* ------------------------------------------------------------------ */
/* Length resolution                                                   */
/* ------------------------------------------------------------------ */

function tokenBlock(selector: string, css: string): Record<string, string> {
  const start = css.indexOf(selector);
  expect(start, `selector ${selector} exists`).toBeGreaterThanOrEqual(0);
  const open = css.indexOf("{", start);
  const close = css.indexOf("\n}", open);
  const body = stripComments(css.slice(open, close));
  const vars: Record<string, string> = {};
  for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    vars[m[1]!] = m[2]!.trim().replace(/\s+/g, " ");
  }
  return vars;
}

const tokensCss = source("src/design/tokens.css");
const THEME_TOKENS_SHIPPED: Record<ThemeName, Record<string, string>> = {
  graphite: tokenBlock(":root {", tokensCss),
  paper: tokenBlock(':root[data-vp-theme="paper"]', tokensCss),
  contrast: tokenBlock(':root[data-vp-theme="contrast"]', tokensCss),
};

/** Floor px for every length token the resolver may meet. */
const TOKEN_FLOOR_PX: Record<string, number> = (() => {
  const floors: Record<string, number> = {
    // Local 48dp floors defined outside tokens.css (asserted below).
    "--reader-touch-target": 48,
    "--vp-sp-target": 48,
    "--reader-font-size": EM_BASE_PX,
  };
  for (const [name, value] of Object.entries(THEME_TOKENS_SHIPPED.graphite)) {
    const px = resolveLengthPx(value, {});
    if (px !== null) floors[name] = px;
  }
  return floors;
})();

function resolveLengthPx(
  rawValue: string,
  tokens: Record<string, number> = TOKEN_FLOOR_PX,
): number | null {
  const value = rawValue.trim().toLowerCase().replace(/!important$/, "").trim();
  const fn = /^(max|min|clamp)\((.*)\)$/.exec(value);
  if (fn) {
    const rawParts = splitTopLevel(fn[2]!, ",");
    // clamp(min, preferred, max): the floor is the min term alone;
    // the preferred term may carry vw and need not resolve.
    if (fn[1] === "clamp") return resolveLengthPx(rawParts[0]!, tokens);
    const parts = rawParts.map((p) => resolveLengthPx(p, tokens));
    if (parts.some((p) => p === null)) return null;
    const nums = parts as number[];
    return fn[1] === "max" ? Math.max(...nums) : Math.min(...nums);
  }
  const varMatch = /^var\((--[\w-]+)(?:\s*,\s*(.+))?\)$/.exec(value);
  if (varMatch) {
    const known = tokens[varMatch[1]!];
    if (known !== undefined) return known;
    return varMatch[2] ? resolveLengthPx(varMatch[2], tokens) : null;
  }
  const length = /^(\d+(?:\.\d+)?)(px|rem|em)$/.exec(value);
  if (length) {
    const n = Number(length[1]);
    return length[2] === "px" ? n : length[2] === "rem" ? n * ROOT_PX : n * EM_BASE_PX;
  }
  return null; // %, vw/vh, calc(), inherit, keywords: not audited
}

describe("audit inventory (the scan really covers src)", () => {
  it("finds every stylesheet and component", () => {
    expect(CSS_FILES).toEqual([
      "src/components/help.css",
      "src/components/panels.css",
      "src/components/settings.css",
      "src/components/toolsHub.css",
      "src/components/wordlab.css",
      "src/design/global.css",
      "src/design/tokens.css",
      "src/editor/editor.css",
      "src/reader/reader.css",
      "src/screenplay/panels.css",
      "src/screenplay/screenplay.css",
      "src/screens/library.css",
      "src/wordlab/flow.css",
    ]);
    expect(TSX_FILES.length).toBeGreaterThan(25);
    expect(ALL_CSS_DECLS.length).toBeGreaterThan(1500);
  });
  it("local 48dp touch floors exist where the resolver assumes them", () => {
    expect(source("src/reader/reader.css")).toContain(
      "--reader-touch-target: max(48px, var(--vp-touch-target))",
    );
    expect(source("src/screenplay/panels.css")).toContain(
      "--vp-sp-target: max(48px, var(--vp-touch-target, 44px))",
    );
    // Identity overhaul raised the app-wide token to the 48dp
    // standard; the old 44 cohort is gone, not re-pinned.
    expect(TOKEN_FLOOR_PX["--vp-touch-target"]).toBe(48);
    expect(TOKEN_FLOOR_PX["--vp-pad-target"]).toBe(48);
  });
});

/* ------------------------------------------------------------------ */
/* Touch targets < 48dp in tool surfaces                              */
/* ------------------------------------------------------------------ */

interface SizeFinding {
  key: string;
  px: number;
}

const SIZE_PROPS = new Set(["min-height", "min-width", "height", "width"]);

function cssSizeFindings(): SizeFinding[] {
  const findings: SizeFinding[] = [];
  for (const d of ALL_CSS_DECLS) {
    if (!SIZE_PROPS.has(d.prop)) continue;
    // Pseudo-elements are paint inside a real target, never a
    // separate tap target (switch thumbs, spines, grab visuals).
    if (/::(before|after)\b/.test(d.selector)) continue;
    const px = resolveLengthPx(d.value);
    if (px === null || px === 0 || px >= MIN_TOUCH) continue;
    findings.push({
      key: `${d.file} | ${d.context || "base"} | ${d.selector} | ${d.prop}`,
      px: Math.round(px * 100) / 100,
    });
  }
  return findings.sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * Every effective CSS size declaration under 48dp, classified.
 * Reasons:
 *  (The old "44-floor" cohort is deleted: identity overhaul raised
 *  --vp-touch-target to 48dp and migrated the explicit 44px sizes.)
 *  - "visual": non-interactive paint (dot, spine, bar, swatch,
 *    letter chip, progress track) inside or beside a real target.
 *  - "label-row": the 22px checkbox/radio glyph; its <label> row
 *    is the 48dp target (SyncPanel choiceStyle, LibraryScreen
 *    privateToggleStyle).
 *  - "compact-height": short-landscape chrome deliberately held
 *    at 44px so the editor keeps the screen (still >= 44).
 */
const G = "src/design/global.css | base";
const CSS_TOUCH_GROUPS: Record<string, [string, number][]> = {
  "compact-height": [
    ["src/design/global.css | @media (max-height: 500px) | .vp-stats__bar | min-height", 44],
    ["src/editor/editor.css | @media (max-height: 500px) | .vp-canvas__title | min-height", 44],
  ],
  "label-row": [
    [`${G} | input[type="checkbox"] | height`, 22],
    [`${G} | input[type="checkbox"] | width`, 22],
    [`${G} | input[type="radio"] | height`, 22],
    [`${G} | input[type="radio"] | width`, 22],
  ],
  visual: [
    ["src/components/toolsHub.css | base | .vp-tools-progress | height", 12],
    [`${G} | .vp-chip__spine | width`, 5],
    [`${G} | .vp-help__spine | width`, 5],
    [`${G} | .vp-lines__rhyme-dot | height`, 9],
    [`${G} | .vp-lines__rhyme-dot | width`, 9],
    [`${G} | .vp-menu__divider | height`, 1],
    [`${G} | .vp-save-status__dot | height`, 8],
    [`${G} | .vp-save-status__dot | width`, 8],
    [`${G} | .vp-sheet__grab | height`, 5],
    [`${G} | .vp-sheet__grab | width`, 42],
    [`${G} | .vp-spine | width`, 5],
    [`${G} | .vp-spinner | height`, 22],
    [`${G} | .vp-spinner | width`, 22],
    ["src/editor/editor.css | base | .vp-editor-surface p | min-height", 18],
    ["src/reader/reader.css | base | .vp-reader__bar-number | width", 37.8],
    ["src/reader/reader.css | base | .vp-reader__block | min-height", 18],
    ["src/reader/reader.css | base | .vp-reader__block--blank | min-height", 10.8],
    ["src/reader/reader.css | base | .vp-reader__jump-spine | width", 4],
    ["src/reader/reader.css | base | .vp-reader__motif | height", 14],
    ["src/reader/reader.css | base | .vp-reader__motif | width", 44],
    ["src/reader/reader.css | base | .vp-reader__progress | height", 4],
    // Track/thumb paint inside the 48dp .vp-reader__switch button.
    ["src/reader/reader.css | base | .vp-reader__switch-thumb | height", 22],
    ["src/reader/reader.css | base | .vp-reader__switch-thumb | width", 22],
    ["src/reader/reader.css | base | .vp-reader__switch-track | height", 28],
    ["src/screenplay/panels.css | base | .vp-sp-character__bar | height", 4],
    ["src/screenplay/panels.css | base | .vp-sp-character__bar | min-width", 2],
    ["src/screenplay/panels.css | base | .vp-sp-revision-chip__swatch | height", 14],
    ["src/screenplay/panels.css | base | .vp-sp-revision-chip__swatch | width", 14],
    ["src/screenplay/panels.css | base | .vp-sp-scene__number | min-width", 36],
    // Screen-reader-only text: intentionally 1px, never a touch target.
    ["src/screenplay/screenplay.css | base | .vp-screenplay__sr-only | height", 1],
    ["src/screenplay/screenplay.css | base | .vp-screenplay__sr-only | width", 1],
    ["src/wordlab/flow.css | base | .vp-flow__beat-gap | width", 8],
    ["src/wordlab/flow.css | base | .vp-flow__cell | height", 9],
    ["src/wordlab/flow.css | base | .vp-flow__cell | width", 9],
    ["src/wordlab/flow.css | base | .vp-flow__line--blank | min-height", 16],
    // Library decorative spine/type-mark/check glyphs inside 48dp rows.
    ["src/screens/library.css | base | .vp-g6-spine | width", 5],
    ["src/screens/library.css | base | .vp-g6-type-mark | min-height", 24],
    ["src/screens/library.css | base | .vp-g6-type-mark | min-width", 24],
    ["src/screens/library.css | base | .vp-j4-check | height", 24],
    ["src/screens/library.css | base | .vp-j4-check | width", 24],
  ],
};
const CSS_TOUCH_ALLOWLIST: Record<string, { px: number; reason: string }> =
  Object.fromEntries(
    Object.entries(CSS_TOUCH_GROUPS).flatMap(([reason, entries]) =>
      entries.map(([key, px]) => [key, { px, reason }]),
    ),
  );

describe("touch targets: CSS sizes under 48dp are all classified", () => {
  it("no unclassified sub-48dp CSS size; no stale allowlist entry", () => {
    const findings = cssSizeFindings();
    const actual = Object.fromEntries(findings.map((f) => [f.key, f.px]));
    const allowed = Object.fromEntries(
      Object.entries(CSS_TOUCH_ALLOWLIST).map(([k, v]) => [k, v.px]),
    );
    expect(actual).toEqual(allowed);
  });
});

/** Inline style sizes in TSX: minHeight/minWidth/height/width. */
function tsxSizeFindings(): { file: string; prop: string; px: number }[] {
  const findings: { file: string; prop: string; px: number }[] = [];
  for (const file of TSX_FILES) {
    const text = stripComments(source(file));
    for (const m of text.matchAll(
      /(?<![-\w])(minHeight|minWidth|height|width):\s*(?:(\d+(?:\.\d+)?)\b|"(\d+(?:\.\d+)?)(px|rem)")/g,
    )) {
      const px =
        m[2] !== undefined
          ? Number(m[2])
          : Number(m[3]) * (m[4] === "rem" ? ROOT_PX : 1);
      if (px === 0 || px >= MIN_TOUCH) continue;
      findings.push({ file, prop: m[1]!, px });
    }
    // Embedded <style> CSS strings (PerformanceStrip et al.).
    for (const m of text.matchAll(
      /(?:^|[{;])\s*(min-height|min-width):\s*(\d+(?:\.\d+)?)(px|rem)\b/g,
    )) {
      const px = Number(m[2]) * (m[3] === "rem" ? ROOT_PX : 1);
      if (px === 0 || px >= MIN_TOUCH) continue;
      findings.push({ file, prop: m[1]!, px });
    }
  }
  return findings;
}

/**
 * TSX sub-48 inline sizes, pinned per file+prop+px count. Identity
 * overhaul migrated every 44px inline target (binder/entity/panelUi/
 * settings/canvas/save/search/presentation) to 48dp and deleted the
 * sub-44 visuals (spines, chevrons, checkbox); survivors are paint,
 * not targets: a 3px progress track (PresentationView), readability
 * distribution bars/rows, and rhyme-heat gutter cells/ticks/letter
 * (the tap target is the full line row, not the cell). New entries
 * must be classified paint like these, never a real target.
 */
const TSX_TOUCH_ALLOWLIST: Record<string, number> = {
  "src/creative/PresentationView.tsx | height | 3px": 1,
  "src/components/toolsHub/ReadabilitySection.tsx | height | 10px": 1,
  "src/components/toolsHub/ReadabilitySection.tsx | minHeight | 24px": 3,
  "src/components/toolsHub/tabs/rhyme.tsx | height | 24px": 1,
  "src/components/toolsHub/tabs/rhyme.tsx | height | 4px": 1,
  "src/components/toolsHub/tabs/rhyme.tsx | minWidth | 18px": 1,
  "src/components/toolsHub/tabs/rhyme.tsx | width | 24px": 1,
  "src/components/toolsHub/tabs/rhyme.tsx | width | 4px": 1,
};

describe("touch targets: TSX inline sizes under 48dp are all classified", () => {
  it("per-file counts match the pinned allowlist exactly", () => {
    const counts: Record<string, number> = {};
    for (const f of tsxSizeFindings()) {
      const key = `${f.file} | ${f.prop} | ${f.px}px`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    expect(counts).toEqual(TSX_TOUCH_ALLOWLIST);
  });
});

/* ------------------------------------------------------------------ */
/* Font sizes under 12px                                               */
/* ------------------------------------------------------------------ */

function cssFontFindings(): SizeFinding[] {
  const findings: SizeFinding[] = [];
  for (const d of ALL_CSS_DECLS) {
    if (d.prop !== "font-size") continue;
    const px = resolveLengthPx(d.value);
    if (px === null) {
      findings.push({
        key: `UNRESOLVED ${d.file} | ${d.selector} | ${d.value}`,
        px: -1,
      });
    } else if (px < MIN_FONT) {
      findings.push({
        key: `${d.file} | ${d.context || "base"} | ${d.selector}`,
        px: Math.round(px * 100) / 100,
      });
    }
  }
  return findings.sort((a, b) => a.key.localeCompare(b.key));
}

describe("font sizes: no CSS text under the 12px secondary floor", () => {
  it("every effective CSS font-size resolves and clears 12px", () => {
    // Fixed in this lane: reader compact buttons were 0.72rem
    // (11.52px) and the narrow-phone section chip 0.6em (10.8px);
    // flow.css 0.68rem is already overridden by its readability
    // block, which cascade-lite honours. Allowlist is empty and
    // must stay that way.
    expect(cssFontFindings()).toEqual([]);
  });
  it("type tokens floor at or above 12px", () => {
    expect(TOKEN_FLOOR_PX["--vp-text-xs"]).toBe(12);
    expect(TOKEN_FLOOR_PX["--vp-text-sm"]).toBeGreaterThanOrEqual(14);
  });
});

/**
 * Inline TSX font sizes under 12px: none. The binder/entity meta
 * labels that were 10.88/11.52px migrated to the 12px floor in the
 * identity overhaul; this allowlist is empty and must stay empty.
 */
const TSX_FONT_ALLOWLIST: Record<string, number> = {};

describe("font sizes: TSX inline text under 12px is pinned, not hidden", () => {
  it("no inline TSX text under 12px ships (allowlist empty)", () => {
    const counts: Record<string, number> = {};
    for (const file of TSX_FILES) {
      const text = stripComments(source(file));
      for (const m of text.matchAll(
        /\bfontSize:\s*(?:(\d+(?:\.\d+)?)\b|"(\d+(?:\.\d+)?)(px|rem)")/g,
      )) {
        const px =
          m[1] !== undefined
            ? Number(m[1])
            : Number(m[2]) * (m[3] === "rem" ? ROOT_PX : 1);
        if (px >= MIN_FONT) continue;
        const key = `${file} | ${Math.round(px * 100) / 100}px`;
        counts[key] = (counts[key] ?? 0) + 1;
      }
      for (const m of text.matchAll(/font-size:\s*(\d+(?:\.\d+)?)(px|rem)\b/g)) {
        const px = Number(m[1]) * (m[2] === "rem" ? ROOT_PX : 1);
        if (px >= MIN_FONT) continue;
        const key = `${file} | embedded ${Math.round(px * 100) / 100}px`;
        counts[key] = (counts[key] ?? 0) + 1;
      }
    }
    expect(counts).toEqual(TSX_FONT_ALLOWLIST);
  });
});

/* ------------------------------------------------------------------ */
/* Icon-only buttons without an accessible name (heuristic)            */
/* ------------------------------------------------------------------ */

interface ButtonScan {
  total: number;
  /** Buttons whose only content is an icon/symbol and which carry
   *  no aria-label/aria-labelledby. `title` alone does not count:
   *  it is not a reliable accessible name on touch. */
  unnamedIconOnly: { file: string; line: number; inner: string }[];
  labelledIconOnly: number;
}

function scanButtons(file: string, raw: string): ButtonScan {
  const text = stripComments(raw);
  const result: ButtonScan = { total: 0, unnamedIconOnly: [], labelledIconOnly: 0 };
  let idx = 0;
  for (;;) {
    const open = text.indexOf("<button", idx);
    if (open < 0) break;
    if (!/[\s>]/.test(text[open + 7] ?? "")) {
      idx = open + 7;
      continue;
    }
    // End of the opening tag, respecting quotes and {brace} depth
    // (arrow functions and comparisons contain raw '>').
    let depth = 0;
    let quote: string | null = null;
    let end = -1;
    for (let j = open; j < text.length; j += 1) {
      const ch = text[j]!;
      if (quote) {
        if (ch === quote && text[j - 1] !== "\\") quote = null;
      } else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
      else if (ch === "{") depth += 1;
      else if (ch === "}") depth -= 1;
      else if (ch === ">" && depth === 0) {
        end = j;
        break;
      }
    }
    if (end < 0) break;
    const attrs = text.slice(open + 7, end);
    if (attrs.trimEnd().endsWith("/")) {
      idx = end + 1;
      continue;
    }
    // Matching </button> with nesting depth.
    let nest = 1;
    let pos = end + 1;
    let innerEnd = -1;
    while (pos < text.length) {
      const nextOpen = text.indexOf("<button", pos);
      const nextClose = text.indexOf("</button>", pos);
      if (nextClose < 0) break;
      if (nextOpen >= 0 && nextOpen < nextClose) {
        nest += 1;
        pos = nextOpen + 7;
      } else {
        nest -= 1;
        if (nest === 0) {
          innerEnd = nextClose;
          break;
        }
        pos = nextClose + 9;
      }
    }
    if (innerEnd < 0) break;
    const inner = text.slice(end + 1, innerEnd);
    idx = innerEnd + 9;
    result.total += 1;

    const hasAriaName = /\baria-(label|labelledby)\s*=/.test(attrs);
    const hasIcon = /<[A-Z]\w*Icon\b|<svg\b/.test(inner);
    // Visible text: tags removed, then {expressions} removed.
    let visible = inner.replace(/<[^>]*>/g, " ");
    let prev = "";
    while (prev !== visible) {
      prev = visible;
      visible = visible.replace(/\{[^{}]*\}/g, " ");
    }
    visible = visible.replace(/\s+/g, " ").trim();
    const hasText = /[A-Za-z]{2,}/.test(visible);
    // Dynamic children: a string literal with words, a template
    // literal, or any non-icon expression is assumed to render a
    // text label (documented heuristic limit in the header).
    const expressions = [...inner.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]!.trim());
    const hasDynamicText = expressions.some(
      (expr) =>
        /["'`][^"'`]*[A-Za-z]{2,}/.test(expr) ||
        (/^[A-Za-z_$][\w$.]*$/.test(expr) && !/icon|glyph|symbol/i.test(expr)) ||
        // {sectionKindLabel(kind)}, {item.name}, {format.toUpperCase()}
        /(label|name|title|text)/i.test(expr) ||
        /\.to(Upper|Lower)Case\(\)/.test(expr),
    );
    const symbolOnly = visible.length > 0 && !/[A-Za-z]/.test(visible);
    const iconOnly = !hasText && !hasDynamicText && (hasIcon || symbolOnly);
    if (iconOnly && hasAriaName) result.labelledIconOnly += 1;
    if (iconOnly && !hasAriaName) {
      result.unnamedIconOnly.push({
        file,
        line: text.slice(0, open).split("\n").length,
        inner: inner.replace(/\s+/g, " ").trim().slice(0, 80),
      });
    }
  }
  return result;
}

describe("icon-only buttons carry an accessible name", () => {
  it("heuristic bites on synthetic violations and passes labelled/text buttons", () => {
    const scan = (jsx: string) => scanButtons("synthetic.tsx", jsx);
    expect(scan(`<button><CloseIcon /></button>`).unnamedIconOnly).toHaveLength(1);
    expect(scan(`<button aria-label="Close"><CloseIcon /></button>`).unnamedIconOnly).toEqual([]);
    expect(scan(`<button><CloseIcon /> Close</button>`).unnamedIconOnly).toEqual([]);
    expect(scan(`<button>×</button>`).unnamedIconOnly).toHaveLength(1);
    expect(scan(`<button title="Close"><CloseIcon /></button>`).unnamedIconOnly).toHaveLength(1);
    expect(scan(`<button>{label}</button>`).unnamedIconOnly).toEqual([]);
    expect(scan(`<button onClick={() => go(1)}>{busy ? "Saving…" : "Save"}</button>`).unnamedIconOnly).toEqual([]);
  });
  it("no unnamed icon-only button ships in src (allowlist is empty)", () => {
    const scans = TSX_FILES.map((f) => scanButtons(f, source(f)));
    const total = scans.reduce((n, s) => n + s.total, 0);
    const labelled = scans.reduce((n, s) => n + s.labelledIconOnly, 0);
    const unnamed = scans.flatMap((s) => s.unnamedIconOnly);
    // Sanity: the scanner really sees the app's buttons, including
    // a healthy population of aria-labelled icon-only controls.
    expect(total).toBeGreaterThan(300);
    // Exactly 20 labelled icon-only controls remain; the rest gained
    // visible text labels in the overhaul. Pin, do not loosen.
    expect(labelled).toBe(20);
    expect(unnamed).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Contrast tokens                                                     */
/* ------------------------------------------------------------------ */

describe("contrast: shipped tokens clear AA in every theme", () => {
  it("auditThemeContrast on parsed tokens.css: zero fails, warns pinned", () => {
    const warnIds: string[] = [];
    for (const theme of THEME_NAMES) {
      const findings = auditThemeContrast(theme, THEME_TOKENS_SHIPPED[theme]);
      expect(
        findings.filter((f) => f.severity === "fail"),
        `${theme} contrast fails`,
      ).toEqual([]);
      warnIds.push(
        ...findings.filter((f) => f.severity === "warn").map((f) => f.id),
      );
    }
    // Known warns, honestly pinned: faint text on the rarely used
    // overlay ground (graphite), three paper hues that pass as
    // marks (>=3:1) but not small text on bg, and decorative
    // hairline borders that must never be a control's only sign.
    expect(warnIds.sort()).toEqual([
      "border:graphite:--vp-color-border-strong:on:--vp-color-surface",
      "border:graphite:--vp-color-border:on:--vp-color-surface",
      "border:paper:--vp-color-border-strong:on:--vp-color-surface",
      "border:paper:--vp-color-border:on:--vp-color-surface",
      "contrast:graphite:--vp-color-faint:on:--vp-color-surface-overlay",
      "mark:paper:--vp-rhyme-0:on:--vp-color-bg",
      "mark:paper:--vp-rhyme-3:on:--vp-color-bg",
      "mark:paper:--vp-rhyme-5:on:--vp-color-bg",
      "mark:paper:--vp-section-adlibs:on:--vp-color-bg",
      "mark:paper:--vp-section-intro:on:--vp-color-bg",
      "mark:paper:--vp-section-verse:on:--vp-color-bg",
    ]);
  });
  it("paper media-query copy matches the explicit paper theme", () => {
    const mediaPaper = tokenBlock(
      ':root:not([data-vp-theme="graphite"]):not([data-vp-theme="contrast"])',
      tokensCss,
    );
    for (const [name, value] of Object.entries(THEME_TOKENS_SHIPPED.paper)) {
      expect(mediaPaper[name], name).toBe(value);
    }
  });
  it("every var(--vp-*, colour) fallback matches the graphite token RGB", () => {
    // Fallbacks only render if tokens.css failed to load; alpha may
    // differ (translucent raised/accent-soft variants), hue may not.
    let checked = 0;
    for (const file of ALL_FILES) {
      if (file === "src/design/tokens.css") continue;
      const text = stripComments(source(file));
      for (const m of text.matchAll(
        /var\((--vp-[\w-]+),\s*(#[0-9a-fA-F]{3,6}|rgba?\([^)]*\))\)/g,
      )) {
        const token = THEME_TOKENS_SHIPPED.graphite[m[1]!];
        expect(token, `${file} fallback for unknown token ${m[1]}`).toBeDefined();
        const fb = parseColor(m[2]!);
        const want = parseColor(token!);
        expect(
          [fb.r, fb.g, fb.b],
          `${file} ${m[1]} fallback ${m[2]} vs token ${token}`,
        ).toEqual([want.r, want.g, want.b]);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(200);
  });
});

describe("contrast: reader un-forked onto the shared tokens", () => {
  const readerCss = source("src/reader/reader.css");
  const readerMode = source("src/components/ReaderMode.tsx");
  it("reader.css carries no raw colour literals; --reader-* alias --vp-*", () => {
    const stripped = stripComments(readerCss);
    expect(stripped).not.toMatch(/#[0-9a-fA-F]{3,6}\b|rgba?\(/);
    for (const alias of [
      "--reader-bg: var(--vp-color-bg)",
      "--reader-surface: var(--vp-color-surface)",
      "--reader-text: var(--vp-color-text)",
      "--reader-muted: var(--vp-color-muted)",
      "--reader-accent: var(--vp-color-accent)",
      "--reader-on-accent: var(--vp-color-on-accent)",
    ]) {
      expect(readerCss).toContain(alias);
    }
  });
  it("ReaderMode injects the chosen theme from THEME_TOKENS", () => {
    expect(readerMode).toContain('import { THEME_TOKENS } from "../design/readability"');
    expect(readerMode).toContain("THEME_TOKENS[typography.theme]");
    expect(readerMode).toContain('"--vp-color-"');
  });
  for (const theme of THEME_NAMES) {
    it(`${theme}: injected palette text pairs clear 4.5:1`, () => {
      const t = THEME_TOKENS_SHIPPED[theme];
      for (const fg of ["--vp-color-text", "--vp-color-muted", "--vp-color-faint", "--vp-color-accent", "--vp-color-accent-strong"]) {
        for (const bg of ["--vp-color-bg", "--vp-color-surface", "--vp-color-surface-raised"]) {
          expect(contrastRatio(t[fg]!, t[bg]!), `${theme} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      for (const fill of ["--vp-color-accent", "--vp-color-accent-strong"]) {
        expect(contrastRatio(t["--vp-color-on-accent"]!, t[fill]!), `${theme} on-accent on ${fill}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

/**
 * Raw colour literals outside var() fallbacks. Everything not
 * listed here must go through the contrast-audited tokens.
 * Categories: modal scrims, theme/revision swatches (the literal
 * IS the thing being shown), screenplay revision tints (border +
 * 12% wash, never text), board spine fallbacks and waveform canvas
 * colours (graphite values, asserted below), the primary-button highlight. (The
 * white-on-danger KNOWN FAIL and the SettingsPanel/CommandPalette
 * literals were fixed by the panels/settings migration.)
 */
const RAW_COLOR_ALLOWLIST: Record<string, number> = {
  "src/audio/peaks.ts | #e8b34b": 1,
  "src/audio/peaks.ts | rgba(155,161,177,0.85)": 1,
  "src/audio/peaks.ts | rgba(232,179,75,0.16)": 1,
  "src/creative/presence.ts | #4cc2ff": 1,
  "src/creative/presence.ts | #4fe3c1": 1,
  "src/creative/presence.ts | #6ee7e0": 1,
  "src/creative/presence.ts | #7ee08a": 1,
  "src/creative/presence.ts | #8ab6ff": 1,
  "src/creative/presence.ts | #b8e356": 1,
  "src/creative/presence.ts | #c792ff": 1,
  "src/creative/presence.ts | #e8a33d": 1,
  "src/creative/presence.ts | #f28bd4": 1,
  "src/creative/presence.ts | #ff7a93": 1,
  "src/creative/presence.ts | #ff9f68": 1,
  "src/creative/presence.ts | #ffd166": 1,
  "src/board/board.ts | #5fc4c9": 1,
  "src/board/board.ts | #7bb8e8": 1,
  "src/board/board.ts | #7bc47f": 1,
  "src/board/board.ts | #9ba1b1": 2,
  "src/board/board.ts | #9d8fe8": 1,
  "src/board/board.ts | #a4c86b": 1,
  "src/board/board.ts | #b49ae0": 1,
  "src/board/board.ts | #c98f6d": 1,
  "src/board/board.ts | #e88bb0": 1,
  "src/board/board.ts | #e89a5b": 1,
  "src/board/board.ts | #e8b34b": 1,
  "src/board/board.ts | #e87fa8": 1,
  "src/board/board.ts | #f0716b": 1,
  "src/design/global.css | #fff": 1,
  "src/design/global.css | rgba(0,0,0,0.5)": 1,
  "src/screenplay/panels.css | #7bb8e8": 1,
  "src/screenplay/panels.css | #7bc47f": 1,
  "src/screenplay/panels.css | #b49a72": 1,
  "src/screenplay/panels.css | #d9c29a": 1,
  "src/screenplay/panels.css | #e05a6b": 1,
  "src/screenplay/panels.css | #e0a83c": 1,
  "src/screenplay/panels.css | #e88bb0": 1,
  "src/screenplay/panels.css | #e8d44b": 1,
  "src/screenplay/panels.css | #e8e6df": 1,
  "src/screenplay/panels.css | #f09a7a": 1,
  "src/screenplay/revisions.ts | #7bb8e8": 1,
  "src/screenplay/revisions.ts | #7bc47f": 1,
  "src/screenplay/revisions.ts | #b49a72": 1,
  "src/screenplay/revisions.ts | #d9c29a": 1,
  "src/screenplay/revisions.ts | #e05a6b": 1,
  "src/screenplay/revisions.ts | #e0a83c": 1,
  "src/screenplay/revisions.ts | #e88bb0": 1,
  "src/screenplay/revisions.ts | #e8d44b": 1,
  "src/screenplay/revisions.ts | #e8e6df": 1,
  "src/screenplay/revisions.ts | #f09a7a": 1,
};

function rawColorCounts(): Record<string, number> {
  // Excluded: token definitions, the readability snapshot, the
  // rhyme palette (own contrast tests), and reader.css (mirror
  // test above). Everything else must use tokens or be listed.
  const excluded = new Set([
    "src/design/tokens.css",
    "src/design/readability.ts",
    "src/editor/rhymeColor.ts",
    "src/reader/reader.css",
  ]);
  const counts: Record<string, number> = {};
  for (const file of ALL_FILES) {
    if (excluded.has(file)) continue;
    let text = stripComments(source(file));
    // Remove var(--token, fallback) — fallbacks are audited above.
    let prev = "";
    while (prev !== text) {
      prev = text;
      text = text.replace(/var\(--[\w-]+,\s*(?:#[0-9a-fA-F]{3,6}|rgba?\([^)]*\))\)/g, "var()");
    }
    for (const m of text.matchAll(/(?<!&)(#[0-9a-fA-F]{3,6}\b|rgba?\([^)]*\))/g)) {
      const literal = m[1]!.toLowerCase().replace(/\s+/g, "");
      const key = `${file} | ${literal}`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return counts;
}

describe("contrast: raw colours outside tokens are classified", () => {
  it("inventory matches the pinned allowlist exactly", () => {
    expect(rawColorCounts()).toEqual(RAW_COLOR_ALLOWLIST);
  });
  it("board spine + waveform literals are graphite token values", () => {
    const graphite = THEME_TOKENS_SHIPPED.graphite;
    const sectionValues = new Set(
      Object.entries(graphite)
        .filter(([name]) => name.startsWith("--vp-section-"))
        .map(([, v]) => v.toLowerCase()),
    );
    for (const [key] of Object.entries(RAW_COLOR_ALLOWLIST)) {
      if (key.startsWith("src/board/board.ts | #")) {
        expect(sectionValues.has(key.split("| ")[1]!), key).toBe(true);
      }
    }
    // Waveform canvas colours are graphite muted/accent RGB; on the
    // paper theme they are marks only, never text.
    const wave = parseColor("rgba(155,161,177,0.85)");
    const muted = parseColor(graphite["--vp-color-muted"]!);
    expect([wave.r, wave.g, wave.b]).toEqual([muted.r, muted.g, muted.b]);
    expect("#e8b34b").toBe(graphite["--vp-color-accent"]);
  });
  it("settings theme mini-pages use tokens, no raw swatch literals", () => {
    for (const key of Object.keys(RAW_COLOR_ALLOWLIST)) {
      expect(key.startsWith("src/components/SettingsPanel.tsx"), key).toBe(false);
    }
    const settingsCss = source("src/components/settings.css");
    expect(stripComments(settingsCss)).not.toMatch(/#[0-9a-fA-F]{3,6}/);
  });
  it("revision tint sets agree between panels.css and revisions.ts", () => {
    const fromCss = Object.keys(RAW_COLOR_ALLOWLIST)
      .filter((k) => k.startsWith("src/screenplay/panels.css | #"))
      .map((k) => k.split("| ")[1])
      .sort();
    const fromTs = Object.keys(RAW_COLOR_ALLOWLIST)
      .filter((k) => k.startsWith("src/screenplay/revisions.ts | #"))
      .map((k) => k.split("| ")[1])
      .sort();
    expect(fromCss).toEqual(fromTs);
    expect(fromCss).toHaveLength(10);
  });
  it("kind badge is a muted ink stamp; text clears 4.5:1 in all themes", () => {
    // Identity overhaul: the rhyme-hue washes are gone (rhyme colours
    // are content ink only); wordlab.css stamps kind in muted mono
    // on transparent, so the ground is surface/raised.
    const wordlabCss = source("src/components/wordlab.css");
    expect(wordlabCss).toMatch(/\.vp-wordlab-sheet \.vp-kind-badge \{[^}]*color: var\(--vp-color-muted\);/);
    expect(wordlabCss).not.toContain("rgba(123,184,232");
    for (const theme of THEME_NAMES) {
      const tokens = THEME_TOKENS_SHIPPED[theme];
      for (const ground of ["--vp-color-surface", "--vp-color-surface-raised"]) {
        expect(
          contrastRatio(tokens["--vp-color-muted"]!, tokens[ground]!),
          `${theme} badge muted on ${ground}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it("recording text is ground-on-danger and clears AA in all themes", () => {
    // Fixed in panels.css (identity overhaul): .vp-perf__btn--recording
    // uses color: var(--vp-color-bg) on the danger fill instead of
    // white, which failed AA in graphite (2.88:1) and contrast (2:1).
    const panelsCss = source("src/components/panels.css");
    expect(panelsCss).toMatch(
      /\.vp-perf__btn--recording \{[^}]*background: var\(--vp-color-danger\);[^}]*color: var\(--vp-color-bg\);/,
    );
    expect(source("src/components/PerformanceStrip.tsx")).not.toContain("#fff");
    for (const theme of THEME_NAMES) {
      const t = THEME_TOKENS_SHIPPED[theme];
      expect(
        contrastRatio(t["--vp-color-bg"]!, t["--vp-color-danger"]!),
        `${theme} ground on danger`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
