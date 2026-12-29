// Identity overhaul lane 8: identity audits
// (docs/BUILD-PAPER-IDENTITY.md §2, §4, §5.3, §6, §9.1-9.4, §9.7).
//
// These are source/CSS audits, deliberately tolerant of the class
// names other lanes choose: they bind to the paper's measurable
// contracts (radii 6-10px, no pill navigation, never-clip toolbar,
// density scale, motion tokens), not to one lane's spelling of
// them. What they cannot see — visible-count density at 412x915,
// screenshot identity read, device lag — is Jane's check in
// docs/TEST-NOTES-IDENTITY.md, not faked here.
//
// Failures against the 4.5.0 tree are the baseline Jane rejected
// (pill tab wall, Word Lab borderRadius:999, scrolling toolbar,
// 44dp touch token, 30px chrome type, no identity motion tokens);
// each test names the paper section that retires it.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = new URL("..", import.meta.url).pathname;
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

function readTree(rel: string, ext: RegExp): string {
  const dir = join(root, rel);
  if (!existsSync(dir)) return "";
  let out = "";
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const child = join(rel, entry.name);
    if (entry.isDirectory()) out += readTree(child, ext);
    else if (ext.test(entry.name)) out += `\n${read(child)}`;
  }
  return out;
}

/** Every file under rel matching ext, as {rel, content} pairs. */
function readTreeFiles(
  rel: string,
  ext: RegExp,
): { rel: string; content: string }[] {
  const dir = join(root, rel);
  if (!existsSync(dir)) return [];
  const out: { rel: string; content: string }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const child = join(rel, entry.name);
    if (entry.isDirectory()) out.push(...readTreeFiles(child, ext));
    else if (ext.test(entry.name)) out.push({ rel: child, content: read(child) });
  }
  return out;
}

const tokensCss = read("src/design/tokens.css");
const globalCss = read("src/design/global.css");
const editorCss = existsSync(join(root, "src/editor/editor.css"))
  ? read("src/editor/editor.css")
  : "";
const toolsHubCss = existsSync(join(root, "src/components/toolsHub.css"))
  ? read("src/components/toolsHub.css")
  : "";
// Identity CSS wherever the foundation/split lanes home it.
const identityCss =
  toolsHubCss +
  readTree("src/toolshub", /\.css$/) +
  readTree("src/components/toolsHub", /\.css$/) +
  readTree("src/components/primitives", /\.css$/);
const wordLabSource = read("src/components/WordLab.tsx");
const hubSource =
  read("src/components/ToolsHub.tsx") +
  readTree("src/toolshub", /\.tsx?$/) +
  readTree("src/components/toolsHub", /\.tsx?$/);

/** First `--name: value;` declaration in tokens.css. */
function token(name: string): string | undefined {
  return tokensCss.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim();
}

function lengthsPx(value: string): number[] {
  return [...value.matchAll(/([\d.]+)(px|rem)/g)].map((m) =>
    m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]),
  );
}

/** Ceiling px: clamp()'s last argument, else the largest length. */
function maxPx(value: string): number {
  const clamp = value.match(/^clamp\((.*)\)$/s);
  if (clamp) {
    const parts = clamp[1]!.split(",");
    return Math.max(...lengthsPx(parts[parts.length - 1]!));
  }
  const lengths = lengthsPx(value);
  return lengths.length ? Math.max(...lengths) : Number.NaN;
}

/** Floor px: clamp()'s first argument, max()'s largest, else min. */
function minPx(value: string): number {
  const clamp = value.match(/^clamp\((.*)\)$/s);
  if (clamp) return Math.max(...lengthsPx(clamp[1]!.split(",")[0]!));
  const lengths = lengthsPx(value);
  if (!lengths.length) return Number.NaN;
  return value.startsWith("max(") ? Math.max(...lengths) : Math.min(...lengths);
}

/** CSS rules as {selector, body} pairs (flat rules; @media bodies
 *  surface as their inner rules, which is what the audits want). */
function cssRules(css: string): { selector: string; body: string }[] {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1]!.trim(),
    body: m[2]!,
  }));
}

/* ------------------------------------------------------------------ */
/* No pill walls (§2.5, §9.2): pills abolished as a default shape;    */
/* only true toggles/knobs and the record dot stay fully round.       */
/* ------------------------------------------------------------------ */

describe("identity: no pill walls", () => {
  it("ToolsHub tab/binder/act controls are not pills", () => {
    const navRules = cssRules(identityCss).filter((rule) =>
      /tab|binder|spine|act/i.test(rule.selector),
    );
    expect(
      navRules.length,
      "tab/binder rules exist to audit (toolsHub.css or split CSS)",
    ).toBeGreaterThan(0);
    for (const rule of navRules) {
      expect(rule.body, rule.selector).not.toMatch(
        /border-radius:\s*(var\(--vp-radius-full\)|999)/,
      );
      const radius = rule.body.match(/border-radius:\s*([\d.]+)px/);
      if (radius) {
        // Binder tab: 6px top radius (§3.1); ceiling is §2.5's 10px.
        expect(Number(radius[1]), rule.selector).toBeLessThanOrEqual(10);
      }
    }
  });

  it("Word Lab modes are margin stamps, not a pill wall (§7.6)", () => {
    expect(wordLabSource).not.toMatch(/borderRadius:\s*999/);
    expect(wordLabSource).not.toMatch(/border-radius:\s*999/);
    expect(wordLabSource, "stamp rail vocabulary").toMatch(/stamp/i);
  });

  it("Word Lab headline word is display serif (§7.6)", () => {
    expect(wordLabSource).toMatch(
      /headline|--vp-font-display|--vp-font-body|Georgia|serif/i,
    );
  });

  // Plan §1.1: the audit greps ALL of src/, not just ToolsHub CSS.
  // A pill radius (999 / --vp-radius-full) is a violation only in a
  // navigation context — tab/binder/spine/toolbar/nav/rail/segment
  // selectors, or inline styles near tab semantics. Legitimately
  // round things stay round and are never flagged: toggles/knobs/
  // switches/thumbs, the record/beat dot, progress bars, tag chips,
  // and floating capsules (pure-focus HUD/exit) are not navigation.
  const NAV_CONTEXT =
    /tab|binder|spine|toolbar|nav|rail|segment|aria-selected|role="tab/i;
  const LEGIT_ROUND = /toggle|knob|switch|thumb|record|dot|beat|bar|chip|hud|exit/i;
  const PILL_RADIUS = /border-?radius:\s*"?[^;,}]*?(999|--vp-radius-full)/i;

  it("no pill navigation anywhere in src/ CSS (§2.5, plan §1.1)", () => {
    const violations: string[] = [];
    for (const { rel, content } of readTreeFiles("src", /\.css$/)) {
      if (rel.endsWith("design/tokens.css")) continue; // token definition
      for (const rule of cssRules(content)) {
        if (
          NAV_CONTEXT.test(rule.selector) &&
          !LEGIT_ROUND.test(rule.selector) &&
          PILL_RADIUS.test(rule.body)
        ) {
          violations.push(`${rel}: ${rule.selector}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("no pill navigation in inline styles anywhere in src/ (§2.5, plan §1.1)", () => {
    const violations: string[] = [];
    for (const { rel, content } of readTreeFiles("src", /\.tsx?$/)) {
      for (const match of content.matchAll(
        /borderRadius:\s*"?[^,}\n]*?(999|--vp-radius-full)/g,
      )) {
        const at = match.index ?? 0;
        // Context: the style object's own name/shape sits just
        // before the radius; tab semantics (role/aria-selected)
        // sit at the use site. Either marks a nav context.
        const context = content.slice(Math.max(0, at - 500), at + 500);
        if (NAV_CONTEXT.test(context) && !LEGIT_ROUND.test(context)) {
          violations.push(`${rel}: …${match[0]}…`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("Canvas page-tools sheet is binder tabs, not a pill strip (plan §1.1)", () => {
    const canvas = read("src/screens/CanvasScreen.tsx");
    expect(canvas).not.toMatch(/borderRadius:\s*999/);
    const stripAt = canvas.indexOf('role="tablist"');
    expect(stripAt, "page-tools tablist exists").toBeGreaterThanOrEqual(0);
    const strip = canvas.slice(stripAt, stripAt + 900);
    // Wraps on a hairline seam; sideways scrolling is gone, so no
    // tab can hide off-edge at 320/360/412px.
    expect(strip).toContain('flexWrap: "wrap"');
    expect(strip).not.toContain("overflowX");
    expect(strip).toContain("borderBottom");
    // TalkBack tab semantics kept.
    expect(strip).toContain('role="tab"');
    expect(strip).toContain("aria-selected");
    // Binder-tab shape: 6px top radius, mono caps, 48dp floor,
    // amber ink line on the active tab.
    const styleAt = canvas.indexOf("binderTabStyle");
    const style = canvas.slice(styleAt, styleAt + 1_600);
    expect(style).toContain("--vp-pad-radius-tab, 6px");
    expect(style).toContain("--vp-font-mono");
    expect(style).toContain('textTransform: "uppercase"');
    expect(style).toContain("minHeight: 48");
    expect(style).toContain("--vp-pad-ink-active");
    expect(style).not.toContain('whiteSpace: "nowrap"');
  });

  it("Binder (hub) and Page tools (sheet) are not both called Tools (plan §1.1)", () => {
    const canvas = read("src/screens/CanvasScreen.tsx");
    expect(canvas).toContain('aria-label="Open binder"');
    expect(canvas).toContain(">Binder</span>");
    expect(canvas).toContain('<h2 className="vp-sheet__title">Page tools</h2>');
    expect(canvas).not.toContain('aria-label="Open tools hub"');
    expect(canvas).not.toContain('aria-label="Open canvas tools"');
  });

  it("radius tokens sit in the 6-10px pad range (§2.5)", () => {
    for (const name of ["--vp-radius-sm", "--vp-radius-md", "--vp-radius-lg"]) {
      const value = token(name);
      expect(value, `${name} exists`).toBeDefined();
      expect(maxPx(value as string), name).toBeLessThanOrEqual(10);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Never-clip toolbar (§5.3, §7.3, §9.1). Source proxies for the     */
/* viewport sweep: two-zone shape, no horizontal-scroll primary      */
/* toolbar, labelled acts capped so 320px cannot clip them.          */
/* ------------------------------------------------------------------ */

describe("identity: never-clip toolbar", () => {
  // The toolbar may move out of CanvasScreen; find its owner file.
  const toolbarOwner =
    readTree("src/screens", /\.tsx?$/).includes('role="toolbar"') ||
    readTree("src/components", /\.tsx?$/).includes('role="toolbar"')
      ? readTree("src/screens", /\.tsx?$/) +
        readTree("src/components", /\.tsx?$/)
      : "";
  const toolbarAt = toolbarOwner.indexOf('role="toolbar"');
  const toolbarJsx =
    toolbarAt >= 0 ? toolbarOwner.slice(toolbarAt, toolbarAt + 4_000) : "";

  it("a labelled toolbar exists to audit", () => {
    expect(toolbarAt).toBeGreaterThanOrEqual(0);
  });

  it("primary toolbar does not scroll horizontally (§5.3.3)", () => {
    for (const css of [globalCss, editorCss, identityCss]) {
      for (const rule of cssRules(css)) {
        if (/^\.vp-toolbar$/.test(rule.selector)) {
          expect(rule.body, ".vp-toolbar").not.toMatch(/overflow-x:\s*auto/);
        }
      }
    }
    // The 4.5.0 scroll-affordance chevrons exist only because the
    // toolbar overflowed; a two-zone toolbar has nothing to afford.
    // (Scoped to the toolbar JSX: a leftover helper in a wiring
    // module is dead code, not a scrolling toolbar.)
    expect(toolbarJsx).not.toContain("canScrollRight");
    expect(toolbarJsx).not.toContain("canScrollLeft");
  });

  it("overflow lives behind one labelled More act (§5.3.2)", () => {
    expect(toolbarJsx).toMatch(/>\s*More\s*</);
  });

  it("labelled primary acts fit the narrowest phone (§5.3.1)", () => {
    // Primary zone ends at the More act; labels after it belong to
    // the overflow sheet, not the bar. "Focus" must not double-count
    // inside "Pure focus".
    const moreAt = toolbarJsx.search(/>\s*More\s*</);
    const primaryJsx = (moreAt >= 0 ? toolbarJsx.slice(0, moreAt) : toolbarJsx)
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, "") // JSX comments are not labels
      .replace(/Pure [Ff]ocus/g, "Pure-focus");
    const labels = [
      "Word Lab", "Pure-focus", "Rhyme", "Focus", "Structure",
      "Prompts", "Read", "Tools", "Binder",
    ].filter((label) =>
      new RegExp(`(?<![A-Za-z])${label}(?![A-Za-z])`).test(primaryJsx),
    );
    if (moreAt >= 0) labels.push("More");
    // §5.3.2: primary acts ≤4 labelled, plus the one More act.
    expect(labels.length, `labelled acts: ${labels.join(", ")}`).toBeLessThanOrEqual(5);
    expect(labels.length).toBeGreaterThanOrEqual(2);
    // Arithmetic floor: 48dp targets + 8px gaps + 32px gutters must
    // fit 320px at any font scale (targets do not scale with font).
    const needed = labels.length * 48 + (labels.length - 1) * 8 + 32;
    expect(needed).toBeLessThanOrEqual(320);
  });
});

/* ------------------------------------------------------------------ */
/* Density + readability (§2.4, §4): furniture shrinks, writing      */
/* never does. Floors are the paper's; contrast stays owned by       */
/* tests/readability.test.ts.                                         */
/* ------------------------------------------------------------------ */

describe("identity: density and readability scale", () => {
  it("sentence text floor stays ≥14px; secondary 12-13px (§4.1-4.2)", () => {
    expect(minPx(token("--vp-text-sm") as string)).toBeGreaterThanOrEqual(14);
    const xs = token("--vp-text-xs") as string;
    expect(minPx(xs)).toBeGreaterThanOrEqual(12);
    expect(maxPx(xs)).toBeLessThanOrEqual(13);
  });

  it("no chrome type above 26px (§2.4)", () => {
    // Display is the only big chrome text, capped at 26px. The fluid
    // xl token is the largest chrome step; editor text is content,
    // not chrome, and is user-adjustable.
    const display =
      token("--vp-pad-text-display") ??
      token("--vp-text-display") ??
      token("--vp-text-xl");
    expect(display, "display/xl token exists").toBeDefined();
    expect(maxPx(display as string)).toBeLessThanOrEqual(26);
  });

  it("instrument labels floor at 12px mono caps (readability floor wins over the 11px sketch)", () => {
    expect(tokensCss).toMatch(
      /--vp-pad-text-instrument:\s*clamp\(0\.75rem,/
    );
    expect(tokensCss).toMatch(/--vp-font-(mono|instrument):[^;]*(mono|ui-monospace)/i);
  });

  it("touch targets floor at 48dp even for 12px labels (§4.1)", () => {
    const touch = token("--vp-touch-target");
    expect(touch, "--vp-touch-target exists").toBeDefined();
    expect(minPx(touch as string)).toBeGreaterThanOrEqual(48);
  });

  it("editor line-height keeps the ≥1.55 reading floor (§2.4)", () => {
    expect(Number(token("--vp-editor-line-height"))).toBeGreaterThanOrEqual(1.55);
  });

  it("amber is the single accent; rhyme ink stays content-only (§2.2)", () => {
    expect(token("--vp-color-bg")).toBe("#101114");
    expect(token("--vp-color-accent")).toBe("#e8b34b");
    // Rhyme palette must not colour binder/tab chrome.
    for (const rule of cssRules(identityCss)) {
      if (/tab|binder|spine|act/i.test(rule.selector)) {
        expect(rule.body, rule.selector).not.toContain("--vp-rhyme-");
      }
    }
  });
});

/* ------------------------------------------------------------------ */
/* Motion tokens (§6.3, §9.7): named tokens only, calm weight,       */
/* reduced motion zeroes them like the existing duration tokens.     */
/* ------------------------------------------------------------------ */

describe("identity: motion tokens", () => {
  // §6.3 character table. `settle` is a gesture spring (no fixed
  // duration) and is audited as an easing below.
  const EXPECTED_MS: Record<string, number> = {
    press: 90,
    ink: 160,
    margin: 220,
    page: 260,
    section: 320,
    exit: 180,
  };

  function motionTokenMs(name: string): number | undefined {
    const value =
      token(`--vp-pad-duration-${name}`) ??
      token(`--vp-duration-${name}`) ??
      token(`--vp-motion-${name}`);
    const ms = value?.match(/([\d.]+)ms/);
    return ms ? Number(ms[1]) : undefined;
  }

  it("press/ink/margin/page/section/exit tokens carry §6.3 durations", () => {
    for (const [name, ms] of Object.entries(EXPECTED_MS)) {
      expect(motionTokenMs(name), `--vp-*-${name}`).toBe(ms);
    }
  });

  it("effects motion never overshoots; exit is faster than entrance", () => {
    // Ink/press/exit are effects (§6.2): ≤200ms, critically damped.
    for (const name of ["press", "ink", "exit"]) {
      expect(motionTokenMs(name) as number, name).toBeLessThanOrEqual(200);
    }
    expect(motionTokenMs("exit") as number).toBeLessThan(
      motionTokenMs("page") as number,
    );
  });

  it("settle spring exists as linear() with a bezier fallback (§6.2)", () => {
    expect(tokensCss).toMatch(/--vp-(pad-)?(ease|motion)-settle:[^;]*linear\(/);
    expect(tokensCss).toMatch(/--vp-ease-[a-z-]*:[^;]*cubic-bezier\(/);
  });

  it("reduced motion zeroes every identity duration token (§6.7)", () => {
    expect(tokensCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(tokensCss).toContain(':root[data-vp-motion="reduced"]');
    for (const name of Object.keys(EXPECTED_MS)) {
      const zeroed = tokensCss.match(
        new RegExp(`--vp-(pad-)?(duration|motion)-${name}:\\s*0ms;`, "g"),
      );
      expect(zeroed?.length, `${name} zeroed under both switches`).toBeGreaterThanOrEqual(2);
    }
  });

  it("identity CSS uses motion tokens, not ad-hoc durations (§9.7)", () => {
    const literalDurations: string[] = [];
    for (const rule of cssRules(identityCss)) {
      for (const decl of rule.body.matchAll(
        /(transition|animation)(-[a-z]+)?:\s*([^;]+);/g,
      )) {
        const value = decl[3]!;
        if (/\d+ms|\d*\.?\d+s\b/.test(value) && !value.includes("var(")) {
          literalDurations.push(`${rule.selector} { ${decl[0]} }`);
        }
      }
    }
    expect(literalDurations).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Sheets + spine vocabulary (§3.1, §3.4): peek/dock/full detents,   */
/* binder acts — the pad's words, present in the shipped source.     */
/* ------------------------------------------------------------------ */

describe("identity: spine, acts, and sheet detents", () => {
  it("ToolsHub is grouped by the five writing acts (§3.2)", () => {
    for (const act of ["Write", "Shape", "Sound-out", "Knowledge", "Keep"]) {
      expect(hubSource.includes(act), `act "${act}"`).toBe(true);
    }
  });

  it("sheets speak peek/dock/full detents, peek by default (§3.4)", () => {
    const sheetSource =
      wordLabSource +
      hubSource +
      readTree("src/components/primitives", /\.tsx?$/) +
      readTree("src/motion", /\.tsx?$/);
    expect(sheetSource).toMatch(/peek/i);
    expect(sheetSource).toMatch(/dock/i);
  });
});
