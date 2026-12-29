// Wave 3 lane 5: bias / license gates (plan §4.7, §9.6-9.7).
//
// One executable gate over the real tree, not fixtures of it:
//  - every flag from every shipped lens names its tradition (flag +
//    Why), carries clean-lane provenance and an off switch, and uses
//    no error/grading language;
//  - disabling any lens removes exactly its flags, others unchanged;
//  - dialect and code-switch fixtures produce zero error flags under
//    every lens, and the descriptive lens names the variety features
//    as systems;
//  - no share-alike / non-commercial / copyleft markers anywhere in
//    src (stricter than datasets alone), outside three pinned,
//    marker-scoped exemptions for mentions that exclude or name the
//    regime; every dataset table's provenance sits in a clean lane;
//  - every shipped tool surface (canvas tabs, library views, Tools
//    hub tabs, registryName lookups) resolves to a plain-language
//    label; surfaces with only a local label are pinned exactly so
//    the registry gap cannot grow silently;
//  - contrast floors hold in both themes (graphite + paper, plus the
//    high-contrast theme) parsed from the shipped tokens.css.
//
// Negative tests prove each auditor actually bites on mutated input.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyzeWithLenses } from "../src/engine/analyze";
import {
  LABEL_GATE,
  LICENSE_MARKERS,
  LICENSE_MARKER_ALLOWLIST,
  auditDatasetProvenance,
  auditFlagTraditions,
  auditToolSurfaces,
  errorLanguageIn,
  scanLicenseMarkers,
  type ToolSurface,
} from "../src/engine/gates";
import { GENRE_PACKS } from "../src/engine/genrePacks";
import {
  DEFAULT_LENS_IDS,
  LENSES,
  LENS_BUNDLES,
  disableLens,
  resolveBundle,
} from "../src/engine/lenses";
import {
  CHORD_QUALITIES,
  FORM_TEMPLATES,
  GROOVE_PATTERNS,
  PROGRESSIONS,
  SCALES,
} from "../src/engine/music";
import { FEET, VERSE_FORMS } from "../src/engine/prosody";
import type {
  EngineInput,
  LensDescription,
  Provenance,
} from "../src/engine/types";
import {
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
  auditLabels,
  auditThemeContrast,
  contrastRatio,
  toolLabel,
  type ThemeName,
} from "../src/design/readability";
import {
  STARTER_LEXICON,
  STARTER_LEXICON_VERSION,
  validateStarterLexicon,
} from "../src/wordlab/starterLexicon";

const read = (path: string): string =>
  readFileSync(new URL(path, import.meta.url), "utf8");

/** Every text file under src/, repo-relative path + contents. */
function srcFiles(): { path: string; text: string }[] {
  const root = new URL("../src/", import.meta.url);
  const files: { path: string; text: string }[] = [];
  const walk = (dir: URL, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        walk(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`);
      } else if (/\.(ts|tsx|css|json)$/.test(entry.name)) {
        files.push({
          path: `src/${prefix}${entry.name}`,
          text: readFileSync(new URL(entry.name, dir), "utf8"),
        });
      }
    }
  };
  walk(root, "");
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

const ALL_LENS_IDS = LENSES.map((lens) => lens.id);

/** Input rich enough that every shipped lens has something to say. */
const RICH_INPUT: EngineInput = {
  title: "Hold the Light",
  lines: [
    "Hold the light, hold the line tonight",
    "Hold the light through the longest night",
    "We were running through the summer rain",
    "And the river carried us home again",
  ],
  sectionLabels: ["verse", "chorus", "verse", "chorus", "bridge", "chorus"],
  chords: ["Dm7", "G7", "Cmaj7", "Am7"],
  key: { tonic: "C" },
  meter: "4/4",
  bpm: 92,
  stressPatterns: ["0101010101", "0101010101", "010101010", "010101010"],
  rhymeKeys: ["ight", "ight", "ain", "ain"],
  onsets: [0, 1.5, 3, 5, 6],
};

const flagsOf = (descriptions: readonly LensDescription[]) =>
  descriptions.flatMap((d) => d.flags);

/* ------------------------------------------------------------------ */
describe("bias gate: every engine flag names its tradition", () => {
  it("all shipped lenses describe the rich input, every flag gated clean", () => {
    const descriptions = analyzeWithLenses(RICH_INPUT, ALL_LENS_IDS);
    expect(descriptions).toHaveLength(LENSES.length);
    for (const description of descriptions) {
      expect(description.status, description.lensId).toBe("described");
      // No silent lens: flags, or honest notes about missing input.
      expect(
        description.flags.length + description.notes.length,
        description.lensId,
      ).toBeGreaterThan(0);
    }
    const flags = flagsOf(descriptions);
    expect(flags.length).toBeGreaterThanOrEqual(LENSES.length);
    expect(auditFlagTraditions(descriptions)).toEqual([]);
    // Spot-check the invariant directly, not only through the auditor.
    for (const flag of flags) {
      const lens = LENSES.find((l) => l.id === flag.lensId)!;
      expect(flag.tradition).toBe(lens.tradition);
      expect(flag.why.tradition).toBe(lens.tradition);
      expect(flag.why.howToDisable).toContain(lens.name);
    }
  });

  it("no lens is default-on; the neutral selection describes nothing", () => {
    expect(DEFAULT_LENS_IDS).toEqual([]);
    for (const lens of LENSES) expect(lens.defaultEnabled).toBe(false);
    expect(analyzeWithLenses(RICH_INPUT, [])).toEqual([]);
    expect(analyzeWithLenses(RICH_INPUT, resolveBundle("neutral"))).toEqual([]);
  });

  it("auditor bites: stripped tradition, error copy, and score key fail", () => {
    const [description] = analyzeWithLenses(RICH_INPUT, ["rap-flow"]);
    const mutated = JSON.parse(JSON.stringify(description)) as LensDescription;
    const flag = mutated.flags[0] as unknown as Record<string, unknown>;
    flag.tradition = "";
    flag.message = "This line is incorrect and is a mistake.";
    flag.score = 42;
    const issues = auditFlagTraditions([mutated]);
    expect(issues.join("\n")).toMatch(/names no tradition/);
    expect(issues.join("\n")).toMatch(/error language/);
    expect(issues.join("\n")).toMatch(/forbidden grading key "score"/);
  });

  it("error-language detector spares honest negation", () => {
    expect(
      errorLanguageIn("Described as a variety feature; never treated as a mistake."),
    ).toBeNull();
    expect(errorLanguageIn("That is not an error in this tradition.")).toBeNull();
    expect(errorLanguageIn("Bad grammar: fix this line.")).not.toBeNull();
    expect(errorLanguageIn("This is wrong.")).not.toBeNull();
  });
});

/* ------------------------------------------------------------------ */
describe("bias gate: disabling a lens removes exactly its flags", () => {
  const baseline = analyzeWithLenses(RICH_INPUT, ALL_LENS_IDS);

  it("for every shipped lens, disable removes its flags and no others", () => {
    for (const lensId of ALL_LENS_IDS) {
      const selection = disableLens(ALL_LENS_IDS, lensId);
      expect(selection).not.toContain(lensId);
      const after = analyzeWithLenses(RICH_INPUT, selection);
      expect(after.map((d) => d.lensId)).not.toContain(lensId);
      expect(flagsOf(after).filter((f) => f.lensId === lensId)).toEqual([]);
      // Every other lens describes identically to the baseline.
      expect(after).toEqual(baseline.filter((d) => d.lensId !== lensId));
      expect(auditFlagTraditions(after)).toEqual([]);
    }
  });

  it("bundle preselects are removable the same way", () => {
    for (const bundle of LENS_BUNDLES) {
      const selection = resolveBundle(bundle.id);
      expect(selection).toEqual([...bundle.lensIds]);
      for (const lensId of bundle.lensIds) {
        const after = analyzeWithLenses(
          RICH_INPUT,
          resolveBundle(bundle.id, { disable: [lensId] }),
        );
        expect(
          flagsOf(after).filter((f) => f.lensId === lensId),
          `${bundle.id} without ${lensId}`,
        ).toEqual([]);
      }
    }
  });
});

/* ------------------------------------------------------------------ */
describe("bias gate: dialect and code-switch fixtures, zero errors", () => {
  const FIXTURES: {
    name: string;
    lines: string[];
    /** Descriptive lens must actively name variety features here. */
    expectVarietyNotes: boolean;
  }[] = [
    {
      name: "African American English aspect and negation",
      lines: [
        "He be working every Saturday morning",
        "She ain't got nothing to prove to nobody",
        "Y'all finna hear the whole story now",
        "She my sister, she been knowing the way home",
      ],
      expectVarietyNotes: true,
    },
    {
      name: "Southern US English",
      lines: [
        "Y'all come back now, you hear",
        "She ain't never late for Sunday dinner",
        "We might could mend that porch by Sunday",
      ],
      expectVarietyNotes: true,
    },
    {
      name: "Scots",
      lines: [
        "I dinnae ken where the old road goes",
        "Aye, the bairns are away to their beds",
      ],
      expectVarietyNotes: false,
    },
    {
      name: "Hiberno-English",
      lines: [
        "I am after finishing the letter to home",
        "Sure, it is himself that is at the door",
      ],
      expectVarietyNotes: false,
    },
    {
      name: "Nigerian, Singapore, and Indian Englishes",
      lines: [
        "No wahala, we go reach there before dark",
        "Can lah, we finish this first then go",
        "What is your good name, please tell me",
      ],
      expectVarietyNotes: false,
    },
    {
      name: "Spanish-English code-switching",
      lines: [
        "Mi gente en el barrio never sleeps",
        "Corazón, la noche is ours tonight",
        "Órale, familia, we ride at dawn",
      ],
      expectVarietyNotes: true,
    },
  ];

  for (const fixture of FIXTURES) {
    it(`${fixture.name}: no error flags under any lens`, () => {
      const input: EngineInput = {
        lines: fixture.lines,
        sectionLabels: ["verse", "chorus"],
        title: "Home",
        chords: ["C", "G", "Am", "F"],
        key: { tonic: "C" },
      };
      const descriptions = analyzeWithLenses(input, ALL_LENS_IDS);
      const flags = flagsOf(descriptions);
      expect(flags.length).toBeGreaterThan(0); // not vacuous
      expect(auditFlagTraditions(descriptions)).toEqual([]);
      for (const flag of flags) {
        expect(["observation", "convention-note", "variety-note"]).toContain(
          flag.kind,
        );
        expect(errorLanguageIn(flag.message), flag.id).toBeNull();
        expect(errorLanguageIn(flag.why.headline), flag.id).toBeNull();
      }
      const descriptive = descriptions.find(
        (d) => d.lensId === "descriptive-grammar",
      )!;
      expect(descriptive.flags.length).toBeGreaterThan(0);
      for (const flag of descriptive.flags) {
        expect(flag.kind).toBe("variety-note");
      }
      if (fixture.expectVarietyNotes) {
        const named = descriptive.flags.filter((f) =>
          f.message.includes("Described as a variety feature"),
        );
        expect(named.length, fixture.name).toBeGreaterThanOrEqual(2);
      }
    });
  }

  it("prescriptive lens notes register, never dialect correctness", () => {
    const [strunk] = analyzeWithLenses(
      {
        lines: [
          "The letter was written by my grandmother in a very careful hand",
          "He be working, and she ain't waiting on nobody",
        ],
      },
      ["strunk-1918"],
    );
    // It may note the passive/intensifier as its school's preference…
    for (const flag of strunk!.flags) {
      expect(flag.kind).toBe("convention-note");
      expect(errorLanguageIn(flag.message)).toBeNull();
      // …but never frames the dialect line itself as a problem.
      expect(flag.subject).not.toBe("line 2");
    }
    expect(auditFlagTraditions([strunk!])).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
describe("license gate: no SA/NC/copyleft markers in src datasets", () => {
  const files = srcFiles();

  it("scans the whole src tree and finds no forbidden markers", () => {
    expect(files.length).toBeGreaterThan(100); // not vacuous
    expect(files.map((f) => f.path)).toContain("src/engine/gates.ts");
    const hits = scanLicenseMarkers(files);
    expect(
      hits,
      hits.map((h) => `${h.path}:${h.line} [${h.markerId}] ${h.excerpt}`).join("\n"),
    ).toEqual([]);
  });

  it("exemptions are exactly the three pinned non-dataset mentions", () => {
    expect(LICENSE_MARKER_ALLOWLIST.map((e) => e.path).sort()).toEqual([
      "src/creative/pluginManifest.ts",
      "src/engine/types.ts",
      "src/sync/webdav.ts",
    ]);
    const markerIds = new Set(LICENSE_MARKERS.map((m) => m.id));
    for (const exemption of LICENSE_MARKER_ALLOWLIST) {
      expect(exemption.reason.trim().length).toBeGreaterThan(20);
      for (const id of exemption.markerIds) expect(markerIds).toContain(id);
    }
  });

  it("scanner detects every marker family in dataset-shaped text", () => {
    const samples: [string, string][] = [
      ["cc-sa", "Licensed under CC BY-SA 4.0, text copied verbatim."],
      ["cc-nc", "Source data: CC-BY-NC-SA 4.0."],
      ["cc-nd", "Source data: CC BY-ND 4.0."],
      ["sa-terms", "Creative Commons Attribution-ShareAlike 4.0."],
      ["nc-terms", "Attribution-NonCommercial terms apply."],
      ["gnu-family", "Derived from the GPL-3.0 dictionary compilation."],
      ["gnu-family", "AGPL server code embedded here."],
      ["gnu-family", "LGPL-2.1 grammar engine bundled."],
      ["fdl", "Text under the GFDL."],
      ["gnu-license", "Licensed under the GNU General Public License."],
      ["reciprocal", "Copyleft dataset, mirrored as-is."],
    ];
    for (const [markerId, text] of samples) {
      const hits = scanLicenseMarkers([
        { path: "src/engine/fakeDataset.ts", text },
      ]);
      expect(hits.map((h) => h.markerId), text).toContain(markerId);
      expect(hits[0]!.line).toBe(1);
    }
  });

  it("exemptions are marker-scoped: they cannot shelter other markers", () => {
    // Copyleft inside the SPDX-vocabulary file still fails.
    expect(
      scanLicenseMarkers([
        { path: "src/creative/pluginManifest.ts", text: "now with GPL-3.0 code" },
      ]).map((h) => h.markerId),
    ).toContain("gnu-family");
    // Share-alike inside the provenance-comment file still fails.
    expect(
      scanLicenseMarkers([
        { path: "src/engine/types.ts", text: "rows copied under CC BY-SA 4.0" },
      ]).map((h) => h.markerId),
    ).toContain("cc-sa");
    // The pinned exclusion mention itself stays clean.
    expect(
      scanLicenseMarkers([
        {
          path: "src/engine/types.ts",
          text: "Share-alike / non-commercial / copyleft material never enters here.",
        },
      ]),
    ).toEqual([]);
  });

  it("every shipped dataset table carries clean-lane provenance", () => {
    const tables: [string, readonly { id?: string; provenance?: Provenance }[]][] = [
      ["lenses", LENSES],
      ["lens bundles", LENS_BUNDLES],
      ["genre packs", GENRE_PACKS],
      ["scales", SCALES],
      ["chord qualities", CHORD_QUALITIES],
      ["progressions", PROGRESSIONS],
      ["groove patterns", GROOVE_PATTERNS],
      ["form templates", FORM_TEMPLATES],
      ["feet", FEET],
      ["verse forms", VERSE_FORMS],
    ];
    for (const [table, rows] of tables) {
      expect(auditDatasetProvenance(rows, table), table).toEqual([]);
    }
    // Starter lexicon: entries and every sense, plus its own gate.
    // Its provenance carries authored/review dates instead of a
    // per-row version; the dataset version is the module constant.
    expect(validateStarterLexicon()).toEqual([]);
    const starterRow = (
      id: string,
      provenance: (typeof STARTER_LEXICON)[number]["provenance"],
    ) => ({
      id,
      provenance: { ...provenance, version: STARTER_LEXICON_VERSION },
    });
    expect(
      auditDatasetProvenance(
        STARTER_LEXICON.map((entry) => starterRow(entry.id, entry.provenance)),
        "starter lexicon",
      ),
    ).toEqual([]);
    const senses = STARTER_LEXICON.flatMap((entry) =>
      entry.senses.map((sense, i) =>
        starterRow(`${entry.id} sense ${i}`, sense.provenance),
      ),
    );
    expect(senses.length).toBeGreaterThanOrEqual(STARTER_LEXICON.length);
    expect(auditDatasetProvenance(senses, "starter senses")).toEqual([]);
  });

  it("provenance auditor bites on a dirty lane and an empty table", () => {
    const dirty = auditDatasetProvenance(
      [
        {
          id: "row",
          provenance: {
            source: "copied dataset",
            licenseLane: "share-alike" as never,
            version: "1",
          },
        },
      ],
      "fake",
    );
    expect(dirty.join("\n")).toMatch(/not a clean lane/);
    expect(auditDatasetProvenance([], "fake")).toHaveLength(1);
  });
});

/* ------------------------------------------------------------------ */
describe("readability gate: label registry covers all tool surfaces", () => {
  const files = srcFiles();
  const byPath = new Map(files.map((f) => [f.path, f.text]));

  function shippedSurfaces(): ToolSurface[] {
    const surfaces: ToolSurface[] = [];

    // Canvas tool tabs: id + the label shown on the tab itself.
    const canvas = byPath.get("src/screens/CanvasScreen.tsx")!;
    const tabsBlock = canvas.slice(
      canvas.indexOf("const TOOL_TABS"),
      canvas.indexOf("];", canvas.indexOf("const TOOL_TABS")),
    );
    for (const match of tabsBlock.matchAll(
      /\{ id: "([a-z-]+)", label: "([^"]+)"/g,
    )) {
      surfaces.push({
        id: match[1]!,
        source: "CanvasScreen TOOL_TABS",
        localName: match[2]!,
      });
    }

    // Library views.
    const library = byPath.get("src/screens/LibraryScreen.tsx")!;
    for (const match of library.matchAll(/view: "([a-z-]+)"/g)) {
      surfaces.push({ id: match[1]!, source: "LibraryScreen views" });
    }

    // Tools hub tabs: id + plain name + one-line explanation, local.
    const hub = byPath.get("src/components/ToolsHub.tsx")!;
    const hubBlock = hub.slice(
      hub.indexOf("const TABS"),
      hub.indexOf("];", hub.indexOf("const TABS")),
    );
    for (const match of hubBlock.matchAll(
      /\{ id: "([a-z-]+)", name: "([^"]+)", explanation: "([^"]+)" \}/g,
    )) {
      surfaces.push({
        id: match[1]!,
        source: "ToolsHub TABS",
        localName: match[2]!,
        localExplanation: match[3]!,
      });
    }

    // Any surface a component looks up in the registry by literal id
    // must actually be in the registry (no silent fallback wording).
    for (const file of files) {
      for (const match of file.text.matchAll(
        /\b(?:registryName|registryExplanation|toolLabel)\("([a-z-]+)"/g,
      )) {
        surfaces.push({ id: match[1]!, source: `${file.path} registry lookup` });
      }
    }
    return surfaces;
  }

  it("extraction is not vacuous: tabs, views, and hub tabs all found", () => {
    const surfaces = shippedSurfaces();
    const from = (source: string) =>
      surfaces.filter((s) => s.source === source).map((s) => s.id);
    expect(from("CanvasScreen TOOL_TABS").length).toBeGreaterThanOrEqual(10);
    expect(new Set(from("LibraryScreen views"))).toEqual(
      new Set(["library", "journal", "inbox", "sync"]),
    );
    expect(from("ToolsHub TABS").sort()).toEqual([
      "continuity",
      "depth",
      "flow",
      "forms",
      "genre",
      "harmony",
      "journal",
      "knowledge",
      "layers",
      "rehearsal",
      "rhetoric",
      "rhyme",
      "scene",
      "story",
      "tension",
      "words",
    ]);
  });

  it("every shipped surface is labeled; local-only set is pinned", () => {
    const audit = auditToolSurfaces(shippedSurfaces(), TOOL_LABELS, TOOL_GROUPS);
    expect(audit.issues).toEqual([]);
    expect(audit.unlabeled).toEqual([]);
    // Canvas tabs and library views resolve through the registry.
    for (const id of [
      "flow", "perform", "voice", "board", "entities", "history",
      "inbox", "clips", "screenplay", "details",
      "library", "journal", "sync",
    ]) {
      expect(audit.registryCovered, id).toContain(id);
      expect(toolLabel(id), id).toBeDefined();
    }
    // Known registry gap, pinned: these Tools hub tabs carry plain
    // local name+explanation but no TOOL_LABELS entry yet. Adding a
    // registry label (or a new local-only surface) must update this
    // pin deliberately — that is the gate doing its job.
    expect(audit.locallyLabeled).toEqual([
      "forms",
      "genre",
      "knowledge",
      "rehearsal",
      "rhyme",
      "story",
      "words",
    ]);
  });

  it("registry itself is complete and plain for every required tool", () => {
    expect(auditLabels().filter((f) => f.severity === "fail")).toEqual([]);
    expect(REQUIRED_TOOL_IDS).toEqual(TOOL_LABELS.map((t) => t.id));
    expect(new Set(REQUIRED_TOOL_IDS).size).toBe(REQUIRED_TOOL_IDS.length);
    for (const id of REQUIRED_TOOL_IDS) expect(toolLabel(id), id).toBeDefined();
    // The gate's structural copy of the budgets cannot drift.
    expect(LABEL_GATE.maxToolNameWords).toBe(
      READABILITY_STANDARD.maxToolNameWords,
    );
    expect(LABEL_GATE.maxExplanationChars).toBe(
      READABILITY_STANDARD.maxExplanationChars,
    );
  });

  it("surface auditor bites on an unlabeled surface", () => {
    const audit = auditToolSurfaces(
      [{ id: "mystery-tool", source: "synthetic" }],
      TOOL_LABELS,
      TOOL_GROUPS,
    );
    expect(audit.unlabeled).toEqual(["mystery-tool"]);
    expect(audit.issues.join("\n")).toMatch(/no registry label/);
  });
});

/* ------------------------------------------------------------------ */
describe("readability gate: contrast floors in both themes", () => {
  const tokensCss = read("../src/design/tokens.css");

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

  // Both everyday themes first, then the high-contrast theme.
  for (const theme of ["graphite", "paper", "contrast"] as const) {
    it(`${theme}: text >= 4.5:1, marks >= 3:1, from shipped tokens.css`, () => {
      const tokens = SHIPPED[theme];
      // Every audited token is present in the shipped CSS (no drift
      // where the snapshot has a token the CSS dropped).
      for (const token of Object.keys(THEME_TOKENS[theme])) {
        expect(tokens[token], `${theme} ${token}`).toBeDefined();
      }
      for (const fg of TEXT_TOKENS) {
        for (const bg of SURFACE_TOKENS.slice(0, 3)) {
          const ratio = contrastRatio(tokens[fg]!, tokens[bg]!);
          expect(
            ratio,
            `${theme} ${fg} on ${bg} = ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(READABILITY_STANDARD.minTextContrast);
        }
      }
      for (const fill of ["--vp-color-accent", "--vp-color-accent-strong"]) {
        expect(
          contrastRatio(tokens["--vp-color-on-accent"]!, tokens[fill]!),
          `${theme} on-accent on ${fill}`,
        ).toBeGreaterThanOrEqual(READABILITY_STANDARD.minTextContrast);
      }
      for (const { text, wash } of SOFT_PAIRS) {
        expect(
          contrastRatio(tokens[text]!, tokens[wash]!, tokens["--vp-color-surface"]!),
          `${theme} ${text} on ${wash}`,
        ).toBeGreaterThanOrEqual(READABILITY_STANDARD.minTextContrast);
      }
      for (const fg of MARK_TOKENS) {
        for (const bg of SURFACE_TOKENS) {
          const ratio = contrastRatio(tokens[fg]!, tokens[bg]!);
          expect(
            ratio,
            `${theme} mark ${fg} on ${bg} = ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(READABILITY_STANDARD.minNonTextContrast);
        }
      }
      // Body text clears the 7:1 target on every surface, and the
      // whole-theme audit reports zero failures on shipped values.
      for (const bg of SURFACE_TOKENS) {
        expect(
          contrastRatio(tokens["--vp-color-text"]!, tokens[bg]!),
          `${theme} body text on ${bg}`,
        ).toBeGreaterThanOrEqual(READABILITY_STANDARD.targetBodyContrast);
      }
      expect(
        auditThemeContrast(theme, tokens).filter((f) => f.severity === "fail"),
      ).toEqual([]);
    });
  }

  it("first-paint light block matches the paper theme it stands in for", () => {
    const light = tokenBlock(
      ':root:not([data-vp-theme="graphite"]):not([data-vp-theme="contrast"])',
    );
    for (const token of [...SURFACE_TOKENS, ...TEXT_TOKENS]) {
      expect(light[token], `light first-paint ${token}`).toBeDefined();
    }
    for (const [token, value] of Object.entries(light)) {
      if (token in SHIPPED.paper) {
        expect(value, `light first-paint ${token} vs paper`).toBe(
          SHIPPED.paper[token],
        );
      }
    }
  });

  it("contrast gate bites when a text token sinks to its background", () => {
    const broken = {
      ...SHIPPED.graphite,
      "--vp-color-faint": SHIPPED.graphite["--vp-color-bg"]!,
    };
    const fails = auditThemeContrast("graphite", broken).filter(
      (f) => f.severity === "fail",
    );
    expect(fails.map((f) => f.id)).toContain(
      "contrast:graphite:--vp-color-faint:on:--vp-color-bg",
    );
    expect(THEME_NAMES).toEqual(["graphite", "paper", "contrast"]);
  });
});
