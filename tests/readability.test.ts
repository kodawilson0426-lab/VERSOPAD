// M14 lane 7: readability standard — contrast, type scale, and the
// plain-language label registry, audited against the shipped
// src/design/tokens.css (parsed here) so the numbers cannot drift
// from what Jane actually sees. Known gaps are pinned as warnings,
// never silently passed: fixing a token should shrink the warn list
// and this file gets updated in the same change.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BASE_TOKENS,
  MARK_TOKENS,
  READABILITY_STANDARD,
  REQUIRED_TOOL_IDS,
  SOFT_PAIRS,
  SURFACE_TOKENS,
  TEXT_TOKENS,
  THEME_NAMES,
  THEME_TOKENS,
  TOOL_GROUPS,
  TOOL_LABELS,
  TYPE_SCALE,
  auditLabels,
  auditReadability,
  auditThemeContrast,
  auditTypeScale,
  compositeOver,
  contrastRatio,
  labelsByGroup,
  meetsContrast,
  minLengthPx,
  parseColor,
  relativeLuminance,
  toolLabel,
} from "../src/design/readability";
import type { ThemeName, ToolLabel } from "../src/design/readability";

const read = (path: string): string =>
  readFileSync(new URL(path, import.meta.url), "utf8");
const tokensCss = read("../src/design/tokens.css");

/** All `--vp-*: value;` pairs in the first block matching `selector`. */
function tokenBlock(selector: string): Record<string, string> {
  const start = tokensCss.indexOf(selector);
  expect(start, `selector ${selector} exists`).toBeGreaterThanOrEqual(0);
  const open = tokensCss.indexOf("{", start);
  const close = tokensCss.indexOf("\n}", open);
  const body = tokensCss.slice(open, close).replace(/\/\*[\s\S]*?\*\//g, "");
  const vars: Record<string, string> = {};
  for (const match of body.matchAll(/(--vp-[a-z0-9-]+):\s*([^;]+);/g)) {
    vars[match[1]!] = match[2]!.trim().replace(/\s+/g, " ");
  }
  return vars;
}

const SHIPPED: Record<ThemeName, Record<string, string>> = {
  graphite: tokenBlock(":root {"),
  paper: tokenBlock(':root[data-vp-theme="paper"]'),
  contrast: tokenBlock(':root[data-vp-theme="contrast"]'),
};
const SHIPPED_BASE = SHIPPED.graphite;

describe("contrast math (WCAG 2.x)", () => {
  it("black on white is 21:1, a color on itself is 1:1", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#e8b34b", "#e8b34b")).toBeCloseTo(1, 5);
    expect(relativeLuminance(parseColor("#ffffff"))).toBeCloseTo(1, 5);
    expect(relativeLuminance(parseColor("#000"))).toBe(0);
  });

  it("is symmetric and never rounds up to a pass", () => {
    expect(contrastRatio("#101114", "#eceef4")).toBeCloseTo(
      contrastRatio("#eceef4", "#101114"),
      10,
    );
    expect(meetsContrast(4.49, 4.5)).toBe(false);
    expect(meetsContrast(4.5, 4.5)).toBe(true);
  });

  it("composites translucent washes over their backdrop", () => {
    const wash = parseColor("rgba(232, 179, 75, 0.14)");
    const solid = compositeOver(wash, parseColor("#17181d"));
    expect(solid.a).toBe(1);
    expect(
      contrastRatio("#e8b34b", "rgba(232, 179, 75, 0.14)", "#17181d"),
    ).toBeCloseTo(contrastRatio("#e8b34b", solid), 10);
    expect(() => contrastRatio("#ffffff", "rgba(0,0,0,0.5)")).toThrow(
      /backdrop/,
    );
  });

  it("rejects values it cannot parse instead of guessing", () => {
    expect(() => parseColor("amber")).toThrow(/unsupported/);
    expect(() => parseColor("rgb(300, 0, 0)")).toThrow(/out of range/);
    expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
  });
});

describe("token snapshot matches shipped tokens.css", () => {
  for (const theme of THEME_NAMES) {
    it(`${theme}: every audited color token is identical`, () => {
      for (const [token, value] of Object.entries(THEME_TOKENS[theme])) {
        expect(SHIPPED[theme][token], `${theme} ${token}`).toBe(value);
      }
    });
  }

  it("base type/touch tokens are identical", () => {
    for (const [token, value] of Object.entries(BASE_TOKENS)) {
      expect(SHIPPED_BASE[token], token).toBe(value);
    }
  });
});

describe("contrast >= 4.5:1 for text in both themes (and high contrast)", () => {
  for (const theme of THEME_NAMES) {
    it(`${theme}: text tokens on bg/surface/raised, from shipped CSS`, () => {
      for (const fg of TEXT_TOKENS) {
        for (const bg of SURFACE_TOKENS.slice(0, 3)) {
          const ratio = contrastRatio(SHIPPED[theme][fg]!, SHIPPED[theme][bg]!);
          expect(
            ratio,
            `${theme} ${fg} on ${bg} = ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(READABILITY_STANDARD.minTextContrast);
        }
      }
    });

    it(`${theme}: button text and soft chips`, () => {
      for (const fill of ["--vp-color-accent", "--vp-color-accent-strong"]) {
        expect(
          contrastRatio(SHIPPED[theme]["--vp-color-on-accent"]!, SHIPPED[theme][fill]!),
          `${theme} on-accent on ${fill}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
      for (const { text, wash } of SOFT_PAIRS) {
        expect(
          contrastRatio(
            SHIPPED[theme][text]!,
            SHIPPED[theme][wash]!,
            SHIPPED[theme]["--vp-color-surface"]!,
          ),
          `${theme} ${text} on ${wash}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`${theme}: section/rhyme marks >= 3:1 on every surface`, () => {
      for (const fg of MARK_TOKENS) {
        for (const bg of SURFACE_TOKENS) {
          const ratio = contrastRatio(SHIPPED[theme][fg]!, SHIPPED[theme][bg]!);
          expect(
            ratio,
            `${theme} ${fg} on ${bg} = ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(READABILITY_STANDARD.minNonTextContrast);
        }
      }
    });

    it(`${theme}: audit reports zero contrast failures`, () => {
      const findings = auditThemeContrast(theme, SHIPPED[theme]);
      expect(findings.filter((f) => f.severity === "fail")).toEqual([]);
    });
  }

  it("body text beats the 7:1 target in every theme", () => {
    for (const theme of THEME_NAMES) {
      for (const bg of SURFACE_TOKENS) {
        expect(
          contrastRatio(SHIPPED[theme]["--vp-color-text"]!, SHIPPED[theme][bg]!),
          `${theme} text on ${bg}`,
        ).toBeGreaterThanOrEqual(READABILITY_STANDARD.targetBodyContrast);
      }
    }
  });

  it("known gaps stay pinned as warnings, not hidden", () => {
    const warnIds = THEME_NAMES.flatMap((theme) =>
      auditThemeContrast(theme, SHIPPED[theme])
        .filter((f) => f.severity === "warn")
        .map((f) => f.id),
    );
    // Graphite faint is 4.39:1 on the overlay surface.
    expect(warnIds).toContain(
      "contrast:graphite:--vp-color-faint:on:--vp-color-surface-overlay",
    );
    // Paper verse/intro/ad-libs hues (and rhyme 0/3/5) are marks, not
    // small text, on the paper background (3.97-4.19:1).
    for (const token of [
      "--vp-section-verse",
      "--vp-section-intro",
      "--vp-section-adlibs",
      "--vp-rhyme-0",
      "--vp-rhyme-3",
      "--vp-rhyme-5",
    ]) {
      expect(warnIds).toContain(`mark:paper:${token}:on:--vp-color-bg`);
    }
    // Hairline borders in graphite/paper are decorative-only.
    expect(warnIds).toContain("border:graphite:--vp-color-border:on:--vp-color-surface");
    expect(warnIds).toContain("border:paper:--vp-color-border-strong:on:--vp-color-surface");
    // High-contrast theme has no contrast warnings at all.
    expect(warnIds.filter((id) => id.includes(":contrast:"))).toEqual([]);
  });
});

describe("minimum type scale", () => {
  it("floors: secondary >= 12px, body >= 14px, editor >= 18px", () => {
    const byRole = new Map(TYPE_SCALE.map((s) => [s.role, s]));
    expect(byRole.get("secondary")!.floorPx).toBeGreaterThanOrEqual(12);
    expect(byRole.get("body")!.floorPx).toBeGreaterThanOrEqual(14);
    expect(byRole.get("editor")!.floorPx).toBeGreaterThanOrEqual(18);
    for (const step of TYPE_SCALE) {
      expect(step.minLineHeight, step.role).toBeGreaterThanOrEqual(
        step.role === "title" || step.role === "display" ? 1.2 : 1.45,
      );
    }
  });

  it("shipped tokens meet the scale; line-height >= 1.45", () => {
    const findings = auditTypeScale(SHIPPED_BASE);
    expect(findings.filter((f) => f.severity === "fail")).toEqual([]);
    expect(minLengthPx(SHIPPED_BASE["--vp-text-xs"]!)).toBe(12);
    expect(minLengthPx(SHIPPED_BASE["--vp-text-sm"]!)).toBe(14);
    expect(minLengthPx(SHIPPED_BASE["--vp-editor-font-size"]!)).toBe(18);
    expect(Number(SHIPPED_BASE["--vp-editor-line-height"])).toBeGreaterThanOrEqual(1.45);
  });

  it("touch-target gap is pinned: token floors at 44dp, standard 48dp", () => {
    const touch = auditTypeScale(SHIPPED_BASE).find(
      (f) => f.id === "touch:--vp-touch-target",
    )!;
    expect(touch.value).toBe(44);
    expect(touch.required).toBe(48);
    expect(touch.severity).toBe("warn");
    expect(minLengthPx("max(48px, 3rem)")).toBe(48);
  });

  it("audit catches a shrunken type token", () => {
    const findings = auditTypeScale({
      ...SHIPPED_BASE,
      "--vp-text-sm": "clamp(0.75rem, 0.8rem, 0.875rem)",
    });
    expect(
      findings.find((f) => f.id === "type:--vp-text-sm")!.severity,
    ).toBe("fail");
  });
});

describe("plain-language label registry is complete", () => {
  it("every required tool has exactly one label, all rules pass", () => {
    const findings = auditLabels();
    expect(findings.filter((f) => f.severity === "fail")).toEqual([]);
    expect(TOOL_LABELS.length).toBe(REQUIRED_TOOL_IDS.length);
    expect(new Set(REQUIRED_TOOL_IDS).size).toBe(REQUIRED_TOOL_IDS.length);
  });

  it("covers every shipped canvas tool tab and library view", () => {
    const canvas = read("../src/screens/CanvasScreen.tsx");
    const tabsBlock = canvas.slice(
      canvas.indexOf("const TOOL_TABS"),
      canvas.indexOf("];", canvas.indexOf("const TOOL_TABS")),
    );
    const tabIds = [...tabsBlock.matchAll(/id: "([a-z-]+)"/g)].map((m) => m[1]!);
    expect(tabIds.length).toBeGreaterThanOrEqual(10);
    for (const id of tabIds) {
      expect(toolLabel(id), `canvas tool tab "${id}" needs a label`).toBeDefined();
    }

    const library = read("../src/screens/LibraryScreen.tsx");
    const viewIds = [...library.matchAll(/view: "([a-z-]+)"/g)].map((m) => m[1]!);
    expect(new Set(viewIds)).toEqual(new Set(["library", "journal", "inbox", "sync"]));
    for (const id of viewIds) {
      expect(toolLabel(id), `library view "${id}" needs a label`).toBeDefined();
    }
    // Wave 13: Library inlines its eight labels for entry size; pin
    // the inlined wording against the registry so it cannot drift.
    for (const id of ["help", "settings", "commands", "library", "journal", "inbox", "sync", "import"]) {
      const label = toolLabel(id)!;
      expect(library, id).toContain(`name: "${label.name}"`);
      expect(library, id).toContain(`explanation: "${label.explanation}"`);
    }
  });

  it("names are plain and short; explanations are one line", () => {
    for (const label of TOOL_LABELS) {
      expect(label.name.split(/\s+/).length, label.id).toBeLessThanOrEqual(
        READABILITY_STANDARD.maxToolNameWords,
      );
      expect(label.explanation, label.id).not.toContain("\n");
      expect(label.explanation.length, label.id).toBeLessThanOrEqual(
        READABILITY_STANDARD.maxExplanationChars,
      );
      expect(label.glance.trim(), label.id).not.toBe("");
      expect(TOOL_GROUPS, label.id).toContain(label.group);
    }
    // The surfaces Jane named first read plainly at a glance.
    expect(toolLabel("word-lab")!.name).toBe("Word Lab");
    expect(toolLabel("entities")!.name).toBe("People and places");
    expect(toolLabel("sync")!.name).toBe("Backup and sync");
  });

  it("groups are scannable: every group has tools, order is dock order", () => {
    const grouped = labelsByGroup();
    expect(grouped.map((g) => g.group)).toEqual([...TOOL_GROUPS]);
    for (const { group, tools } of grouped) {
      expect(tools.length, group).toBeGreaterThanOrEqual(2);
    }
    expect(grouped.flatMap((g) => g.tools)).toHaveLength(TOOL_LABELS.length);
  });

  it("audit catches missing, jargon, and rambling labels", () => {
    const broken: ToolLabel[] = [
      {
        id: "word-lab",
        name: "Lexicon prosody engine",
        explanation: "x".repeat(200),
        group: "Write",
        glance: "",
        keywords: [],
      },
    ];
    const findings = auditLabels(broken, ["word-lab", "flow"]);
    const fails = findings.filter((f) => f.severity === "fail");
    expect(fails.map((f) => f.id)).toContain("label:missing:flow");
    expect(fails.map((f) => f.id)).toContain("label:word-lab");
    expect(fails.find((f) => f.id === "label:word-lab")!.message).toMatch(/jargon/);
  });
});

describe("whole-standard audit", () => {
  it("shipped tokens + registry: no failures, warnings are the known gaps", () => {
    const audit = auditReadability({ themes: SHIPPED, baseTokens: SHIPPED_BASE });
    expect(audit.ok).toBe(true);
    expect(audit.summary.fail).toBe(0);
    expect(audit.summary.pass).toBeGreaterThan(300);
    const warnCategories = new Set(
      audit.findings.filter((f) => f.severity === "warn").map((f) => f.category),
    );
    // Only contrast hairlines/marks and the 44dp touch floor warn;
    // type and labels are fully clean.
    expect(warnCategories).toEqual(new Set(["contrast", "touch"]));
    for (const finding of audit.findings) {
      expect(finding.message, finding.id).not.toContain("\n");
    }
  });

  it("defaults audit the snapshot with the same verdict", () => {
    const audit = auditReadability();
    expect(audit.ok).toBe(true);
    expect(audit.summary.fail).toBe(0);
  });
});
