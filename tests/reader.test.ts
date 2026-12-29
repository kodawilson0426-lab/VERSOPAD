/*
 * Reader Mode model tests (lane G9). Pure logic only — the component is
 * a thin shell over src/reader/model.ts. Covers extraction for all six
 * docTypes, the private-document contract, typography clamps, the
 * responsive viewport matrix (320x568 … 800x1280, landscape, font
 * scale), progress/current-section math, teleprompter math, chrome
 * rules, and reader.css staying in sync with the shared design tokens.
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { ReaderMode } from "../src/components/ReaderMode";
import { describe, expect, it } from "vitest";
import {
  advanceAutoScroll,
  adjacentSectionIndex,
  buildReaderDocument,
  clampAutoScrollSpeed,
  clampTypography,
  classifyViewport,
  currentSectionIndex,
  estimateReadingMinutes,
  isReaderLocked,
  isTapGesture,
  mayAutoHideChrome,
  readerDefaultsFor,
  scrollProgress,
  sectionScrollTarget,
  shouldAutoStartAutoScroll,
  stepFontSize,
  stepLineHeight,
  typographyFromSettings,
} from "../src/reader/model";
import type { ReaderDocumentInput } from "../src/reader/model";
import { DEFAULT_SETTINGS } from "../src/settings";
import type { VersoSettings } from "../src/settings";

function docJson(
  sections: Array<{
    kind: string;
    label: string;
    blocks: Array<string | { heading: string; level?: number }>;
  }>,
): string {
  return JSON.stringify({
    type: "doc",
    content: sections.map((section, i) => ({
      type: "section",
      attrs: { id: `s${i + 1}`, kind: section.kind, label: section.label },
      content: section.blocks.map((block) =>
        typeof block === "string"
          ? block === ""
            ? { type: "paragraph" }
            : { type: "paragraph", content: [{ type: "text", text: block }] }
          : {
              type: "heading",
              attrs: { level: block.level ?? 1 },
              content: [{ type: "text", text: block.heading }],
            },
      ),
    })),
  });
}

const base = (patch: Partial<ReaderDocumentInput>): ReaderDocumentInput => ({
  title: "Test",
  docType: "general",
  ...patch,
});

/* --------------------------- extraction --------------------------- */

describe("reader extraction: song", () => {
  it("keeps stored sections, spines kinds, and per-section bar numbers", () => {
    const doc = buildReaderDocument(
      base({
        docType: "song",
        bodyJson: docJson([
          { kind: "intro", label: "Intro", blocks: ["cold open line"] },
          {
            kind: "verse",
            label: "Verse 1",
            blocks: ["first bar", "", "second bar", "third bar"],
          },
          { kind: "hook", label: "Hook", blocks: ["sing it back"] },
        ]),
      }),
    );
    expect(doc.locked).toBe(false);
    expect(doc.sections.map((s) => s.label)).toEqual(["Intro", "Verse 1", "Hook"]);
    expect(doc.sections.map((s) => s.kind)).toEqual(["intro", "verse", "hook"]);
    // Blank block gets no bar; numbering restarts each section.
    expect(doc.sections[1].blocks.map((b) => b.barNumber)).toEqual([1, null, 2, 3]);
    expect(doc.sections[2].blocks[0].barNumber).toBe(1);
    expect(doc.sections[1].lineCount).toBe(3);
    expect(readerDefaultsFor("song").showBarNumbers).toBe(true);
    expect(readerDefaultsFor("song").showSpines).toBe(true);
  });

  it("recovers sections from bracket labels in plain text", () => {
    const doc = buildReaderDocument(
      base({
        docType: "song",
        bodyText: "[Verse 1]\nline one\nline two\n\n[Chorus]\nhook line",
      }),
    );
    expect(doc.sections.map((s) => [s.kind, s.label])).toEqual([
      ["verse", "Verse 1"],
      ["chorus", "Chorus"],
    ]);
    expect(doc.sections[0].blocks.map((b) => b.text)).toEqual(["line one", "line two"]);
  });

  it("falls back to blank-line groups without labels", () => {
    const doc = buildReaderDocument(
      base({ docType: "song", bodyText: "a\nb\n\nc" }),
    );
    expect(doc.sections).toHaveLength(2);
    expect(doc.sections[1].blocks[0].text).toBe("c");
  });

  it("preserves strong/em marks and hard-break lines from bodyJson", () => {
    const bodyJson = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "section",
          attrs: { id: "s1", kind: "verse", label: "Verse 1" },
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "loud ", marks: [{ type: "strong" }] },
                { type: "text", text: "soft", marks: [{ type: "em" }] },
                { type: "hard_break" },
                { type: "text", text: "next line" },
              ],
            },
          ],
        },
      ],
    });
    const doc = buildReaderDocument(base({ docType: "song", bodyJson }));
    const block = doc.sections[0].blocks[0];
    expect(block.lines).toHaveLength(2);
    expect(block.lines[0].segments).toEqual([
      { text: "loud ", strong: true },
      { text: "soft", em: true },
    ]);
    expect(block.barNumber).toBe(1); // one paragraph = one bar
  });
});

describe("reader extraction: novel", () => {
  it("keeps chapter sections and heading blocks from bodyJson", () => {
    const doc = buildReaderDocument(
      base({
        docType: "novel",
        bodyJson: docJson([
          {
            kind: "chapter",
            label: "Chapter 1",
            blocks: [{ heading: "The Door", level: 1 }, "It was open."],
          },
          { kind: "chapter", label: "Chapter 2", blocks: ["She stepped through."] },
        ]),
      }),
    );
    expect(doc.sections.map((s) => s.kind)).toEqual(["chapter", "chapter"]);
    expect(doc.sections[0].blocks[0].role).toBe("heading");
    expect(doc.sections[0].blocks[1].role).toBe("paragraph");
    expect(doc.sections[0].blocks[1].barNumber).toBeNull();
    expect(readerDefaultsFor("novel").showSpines).toBe(false);
  });

  it("splits plain text on chapter headings, opening kept and labeled", () => {
    const doc = buildReaderDocument(
      base({
        docType: "novel",
        bodyText:
          "Prologue text.\n\nChapter 1\nFirst chapter line.\n\nChapter 2: The Return\nSecond.",
      }),
    );
    expect(doc.sections.map((s) => s.label)).toEqual([
      "Opening",
      "Chapter 1",
      "Chapter 2: The Return",
    ]);
    expect(doc.sections.every((s) => s.labelVisible)).toBe(true);
  });
});

describe("reader extraction: poem", () => {
  it("blank-line groups become stanzas in plain text", () => {
    const doc = buildReaderDocument(
      base({ docType: "poem", bodyText: "roses\nviolets\n\nsugar\nsweet" }),
    );
    expect(doc.sections.map((s) => [s.kind, s.label])).toEqual([
      ["stanza", "Stanza 1"],
      ["stanza", "Stanza 2"],
    ]);
    expect(readerDefaultsFor("poem").preserveLineBreaks).toBe(true);
    expect(readerDefaultsFor("poem").showBarNumbers).toBe(false);
  });

  it("keeps stored stanza sections from bodyJson", () => {
    const doc = buildReaderDocument(
      base({
        docType: "poem",
        bodyJson: docJson([
          { kind: "stanza", label: "Stanza 1", blocks: ["one", "two"] },
        ]),
      }),
    );
    expect(doc.sections[0].kind).toBe("stanza");
    expect(doc.lineCount).toBe(2);
  });
});

describe("reader extraction: screenplay", () => {
  const fountain = [
    "Title: Night Bus",
    "Author: Jane",
    "",
    "INT. BUS - NIGHT",
    "",
    "Rain on the windows.",
    "",
    "MARA",
    "(quietly)",
    "We missed the stop.",
    "",
    "EXT. DEPOT - DAWN #2#",
    "",
    "Empty platform.",
    "",
    "CUT TO:",
    "",
    "[[a note that is not reading matter]]",
  ].join("\n");

  it("formats Fountain elements and groups scenes", () => {
    const doc = buildReaderDocument(
      base({ docType: "screenplay", bodyText: fountain }),
    );
    expect(doc.sections.map((s) => s.label)).toEqual([
      "Title page",
      "INT. BUS - NIGHT",
      "EXT. DEPOT - DAWN  #2#",
    ]);
    const scene = doc.sections[1];
    expect(scene.blocks.map((b) => b.screenplayType)).toEqual([
      "action",
      "character",
      "parenthetical",
      "dialogue",
    ]);
    expect(readerDefaultsFor("screenplay").monospace).toBe(true);
    // Notes are omitted from the clean reading page.
    const allText = doc.sections.flatMap((s) => s.blocks.map((b) => b.text)).join(" ");
    expect(allText).not.toContain("not reading matter");
  });

  it("derives Fountain source from bodyJson when bodyText is absent", () => {
    const doc = buildReaderDocument(
      base({
        docType: "screenplay",
        bodyJson: docJson([
          {
            kind: "scene",
            label: "Scene 1",
            blocks: ["INT. ROOM - DAY", "", "A chair."],
          },
        ]),
      }),
    );
    expect(doc.sections[0].label).toBe("INT. ROOM - DAY");
    expect(doc.sections[0].blocks[0].screenplayType).toBe("action");
  });
});

describe("reader extraction: journal + general", () => {
  it("journal: one unlabeled section from bodyJson", () => {
    const doc = buildReaderDocument(
      base({
        docType: "journal",
        bodyJson: docJson([
          { kind: "part", label: "Part 1", blocks: ["Dear diary.", "Today was long."] },
        ]),
      }),
    );
    expect(doc.sections).toHaveLength(1);
    expect(doc.sections[0].labelVisible).toBe(false);
    expect(doc.wordCount).toBe(5);
  });

  it("general: markdown headings become sections in plain text", () => {
    const doc = buildReaderDocument(
      base({
        docType: "general",
        bodyText: "Intro paragraph.\n\n# Notes\nSome notes.\n\n# Later\nMore.",
      }),
    );
    expect(doc.sections.map((s) => s.label)).toEqual(["Document", "Notes", "Later"]);
    expect(doc.sections[0].labelVisible).toBe(true);
  });

  it("empty and damaged inputs never throw and read as empty", () => {
    for (const docType of ["song", "novel", "poem", "screenplay", "journal", "general"] as const) {
      const doc = buildReaderDocument(base({ docType, bodyJson: "{not json", bodyText: "" }));
      expect(doc.isEmpty).toBe(true);
      expect(doc.wordCount).toBe(0);
    }
    const noTitle = buildReaderDocument(base({ title: "  ", bodyText: "words here" }));
    expect(noTitle.title).toBe("Untitled");
  });

  it("reading-time estimate is slower for verse than prose", () => {
    expect(estimateReadingMinutes(0, "novel")).toBe(0);
    expect(estimateReadingMinutes(400, "novel")).toBe(2);
    expect(estimateReadingMinutes(400, "song")).toBe(3);
    expect(estimateReadingMinutes(10, "poem")).toBe(1);
  });
});

/* ------------------------- private contract ------------------------ */

describe("reader private-document contract", () => {
  const privateDoc = base({
    title: "Private entry",
    docType: "journal",
    metadata: { private: true, crypto: { salt: "s", iv: "i", iterations: 210000 } },
    bodyJson: "base64ciphertextthatmustneverrender",
    bodyText: "",
  });

  it("locked without unlockedContent: no sections, generic title", () => {
    expect(isReaderLocked(privateDoc)).toBe(true);
    const doc = buildReaderDocument(privateDoc);
    expect(doc.locked).toBe(true);
    expect(doc.sections).toEqual([]);
    expect(doc.title).toBe("Private document");
    expect(doc.isEmpty).toBe(false);
  });

  it("stored fields are ignored even if they look like plaintext", () => {
    const doc = buildReaderDocument({
      ...privateDoc,
      bodyText: "leaked plaintext",
      bodyJson: docJson([{ kind: "part", label: "P", blocks: ["leaked"] }]),
    });
    expect(doc.locked).toBe(true);
    expect(doc.wordCount).toBe(0);
  });

  it("renders only the explicitly unlocked content", () => {
    const doc = buildReaderDocument({
      ...privateDoc,
      unlockedContent: {
        title: "Real title",
        bodyText: "Dear diary, unlocked.",
      },
    });
    expect(doc.locked).toBe(false);
    expect(doc.title).toBe("Real title");
    expect(doc.wordCount).toBe(3);
  });

  it("unlocked-but-empty is empty, not locked", () => {
    const doc = buildReaderDocument({
      ...privateDoc,
      unlockedContent: { title: "Empty", bodyText: "" },
    });
    expect(doc.locked).toBe(false);
    expect(doc.isEmpty).toBe(true);
  });

  it("non-private documents read stored fields normally", () => {
    const doc = buildReaderDocument(
      base({ metadata: { private: false }, bodyText: "hello world" }),
    );
    expect(doc.locked).toBe(false);
    expect(doc.wordCount).toBe(2);
  });
});

/* ---------------------------- typography --------------------------- */

describe("reader typography", () => {
  const settings: VersoSettings = {
    ...DEFAULT_SETTINGS,
    theme: "paper",
    editorFontSizeRem: 1.25,
    editorLineHeight: 1.9,
  };

  it("defaults come from shared settings, theme resolved", () => {
    expect(typographyFromSettings(settings, true)).toEqual({
      theme: "paper",
      fontSizeRem: 1.25,
      lineHeight: 1.9,
    });
    expect(
      typographyFromSettings({ ...settings, theme: "system" }, true).theme,
    ).toBe("graphite");
    expect(
      typographyFromSettings({ ...settings, theme: "system" }, false).theme,
    ).toBe("paper");
  });

  it("clamps to reader ranges and rejects bad values per-field", () => {
    const clamped = clampTypography({
      theme: "contrast",
      fontSizeRem: 99,
      lineHeight: 0.5,
    });
    expect(clamped).toEqual({ theme: "contrast", fontSizeRem: 1.75, lineHeight: 1.4 });
    const fallback = typographyFromSettings(settings, true);
    expect(
      clampTypography({ fontSizeRem: Number.NaN }, fallback).fontSizeRem,
    ).toBe(1.25);
  });

  it("steppers move by exact steps and stop at the ends", () => {
    let t = typographyFromSettings(DEFAULT_SETTINGS, true);
    t = stepFontSize(t, 1);
    expect(t.fontSizeRem).toBeCloseTo(1.1875);
    for (let i = 0; i < 40; i++) t = stepFontSize(t, 1);
    expect(t.fontSizeRem).toBe(1.75);
    for (let i = 0; i < 40; i++) t = stepLineHeight(t, -1);
    expect(t.lineHeight).toBe(1.4);
  });
});

/* ----------------------------- viewport ---------------------------- */

describe("reader viewport classification", () => {
  // [width, height, widthClass, heightClass, orientation]
  const matrix: Array<[number, number, string, string, string]> = [
    [320, 568, "compact", "medium", "portrait"],
    [360, 640, "compact", "medium", "portrait"],
    [412, 915, "compact", "expanded", "portrait"],
    [600, 960, "medium", "expanded", "portrait"],
    [800, 1280, "medium", "expanded", "portrait"],
    [915, 412, "expanded", "compact", "landscape"],
    [640, 360, "medium", "compact", "landscape"],
    [1280, 800, "expanded", "medium", "landscape"],
    [840, 1200, "expanded", "expanded", "portrait"],
  ];

  it.each(matrix)("%ix%i -> %s/%s %s", (w, h, widthClass, heightClass, orientation) => {
    const v = classifyViewport(w, h);
    expect(v.widthClass).toBe(widthClass);
    expect(v.heightClass).toBe(heightClass);
    expect(v.orientation).toBe(orientation);
  });

  it("compact phones fill the width; larger screens center a measure", () => {
    expect(classifyViewport(320, 568).columnMaxWidthRem).toBeNull();
    expect(classifyViewport(412, 915).columnMaxWidthRem).toBeNull();
    expect(classifyViewport(600, 960).columnMaxWidthRem).toBe(38);
    expect(classifyViewport(800, 1280).columnMaxWidthRem).toBe(38);
    expect(classifyViewport(1280, 800).columnMaxWidthRem).toBe(42);
    // 320px phone keeps a usable text width after gutters.
    const narrow = classifyViewport(320, 568);
    expect(320 - narrow.gutterPx * 2).toBeGreaterThanOrEqual(280);
  });

  it("controls: full-width bar on phones, centered cap on larger screens", () => {
    expect(classifyViewport(412, 915).controlMaxWidthPx).toBeNull();
    expect(classifyViewport(600, 960).controlMaxWidthPx).toBe(600);
    expect(classifyViewport(1280, 800).controlMaxWidthPx).toBe(680);
    // Landscape phones read expanded-width but compact-height:
    // capped centered controls + slim chrome.
    const landscape = classifyViewport(915, 412);
    expect(landscape.controlMaxWidthPx).toBe(680);
    expect(landscape.shortHeight).toBe(true);
    expect(classifyViewport(412, 915).shortHeight).toBe(false);
  });

  it("typography scales gently with viewport size", () => {
    expect(classifyViewport(320, 568).typographyScale).toBeLessThan(1);
    expect(classifyViewport(412, 915).typographyScale).toBe(1);
    expect(classifyViewport(800, 1280).typographyScale).toBeGreaterThan(1);
    expect(classifyViewport(1280, 800).typographyScale).toBeGreaterThan(
      classifyViewport(800, 1280).typographyScale,
    );
  });

  it("large font scale shrinks effective width (layout adapts, text not double-scaled)", () => {
    const normal = classifyViewport(800, 1280, 1);
    const largeFont = classifyViewport(800, 1280, 1.6);
    expect(normal.widthClass).toBe("medium");
    expect(largeFont.effectiveWidth).toBeCloseTo(500);
    expect(largeFont.widthClass).toBe("compact");
    expect(largeFont.columnMaxWidthRem).toBeNull();
    // Degenerate inputs are safe.
    expect(classifyViewport(0, 0).aspectRatio).toBe(0);
    expect(classifyViewport(Number.NaN, 800).width).toBe(0);
  });
});

/* --------------------- progress / section tracking ------------------ */

describe("reader progress + section tracking", () => {
  it("progress fraction, percent, ends; fits-viewport reads complete", () => {
    expect(scrollProgress(0, 2000, 1000)).toEqual({
      fraction: 0,
      percent: 0,
      atStart: true,
      atEnd: false,
    });
    expect(scrollProgress(500, 2000, 1000).percent).toBe(50);
    expect(scrollProgress(9999, 2000, 1000).fraction).toBe(1);
    expect(scrollProgress(0, 800, 1000)).toEqual({
      fraction: 1,
      percent: 100,
      atStart: true,
      atEnd: true,
    });
  });

  it("current section follows the activation line", () => {
    const offsets = [0, 600, 1400, 2600];
    expect(currentSectionIndex(offsets, 0, 800)).toBe(0);
    expect(currentSectionIndex(offsets, 400, 800)).toBe(1); // line at 680
    expect(currentSectionIndex(offsets, 1200, 800)).toBe(2); // line at 1480
    expect(currentSectionIndex(offsets, 5000, 800)).toBe(3);
    expect(currentSectionIndex([], 0, 800)).toBe(-1);
  });

  it("prev/next clamp at the ends; jump target respects inset + max", () => {
    expect(adjacentSectionIndex(0, -1, 4)).toBe(0);
    expect(adjacentSectionIndex(3, 1, 4)).toBe(3);
    expect(adjacentSectionIndex(1, 1, 4)).toBe(2);
    expect(adjacentSectionIndex(0, 1, 0)).toBe(-1);
    expect(sectionScrollTarget(600, 16, 2000)).toBe(584);
    expect(sectionScrollTarget(10, 16, 2000)).toBe(0);
    expect(sectionScrollTarget(5000, 16, 2000)).toBe(2000);
  });
});

/* ---------------------------- teleprompter -------------------------- */

describe("reader auto-scroll", () => {
  it("advances by speed x time and stops exactly at the end", () => {
    expect(advanceAutoScroll(0, 1000, 1000, 36)).toEqual({
      scrollTop: 36,
      atEnd: false,
    });
    expect(advanceAutoScroll(990, 1000, 1000, 36)).toEqual({
      scrollTop: 1000,
      atEnd: true,
    });
    expect(advanceAutoScroll(0, 0, 1000, 36).atEnd).toBe(true);
    expect(advanceAutoScroll(100, 1000, -50, 36).scrollTop).toBe(100);
  });

  it("speed clamps to the supported range", () => {
    expect(clampAutoScrollSpeed(1)).toBe(8);
    expect(clampAutoScrollSpeed(999)).toBe(140);
    expect(clampAutoScrollSpeed(Number.NaN)).toBe(36);
  });

  it("reduced motion / locked / empty veto auto-start on open", () => {
    const ok = { requestedOnOpen: true, reducedMotion: false, locked: false, isEmpty: false };
    expect(shouldAutoStartAutoScroll(ok)).toBe(true);
    expect(shouldAutoStartAutoScroll({ ...ok, reducedMotion: true })).toBe(false);
    expect(shouldAutoStartAutoScroll({ ...ok, locked: true })).toBe(false);
    expect(shouldAutoStartAutoScroll({ ...ok, isEmpty: true })).toBe(false);
    expect(shouldAutoStartAutoScroll({ ...ok, requestedOnOpen: false })).toBe(false);
  });
});

/* ------------------------------- chrome ----------------------------- */

describe("reader chrome rules", () => {
  it("auto-hide is blocked by open panel, focus inside, or locked state", () => {
    const free = { panelOpen: false, focusWithinChrome: false, locked: false };
    expect(mayAutoHideChrome(free)).toBe(true);
    expect(mayAutoHideChrome({ ...free, panelOpen: true })).toBe(false);
    expect(mayAutoHideChrome({ ...free, focusWithinChrome: true })).toBe(false);
    expect(mayAutoHideChrome({ ...free, locked: true })).toBe(false);
  });

  it("tap vs scroll-drag discrimination", () => {
    expect(isTapGesture({ dxPx: 3, dyPx: 4, durationMs: 120 })).toBe(true);
    expect(isTapGesture({ dxPx: 0, dyPx: 80, durationMs: 120 })).toBe(false);
    expect(isTapGesture({ dxPx: 0, dyPx: 0, durationMs: 900 })).toBe(false);
  });
});

/* --------------------- CSS / design-token sync ---------------------- */

describe("reader.css stays one system with the design tokens", () => {
  const readerCss = readFileSync(
    new URL("../src/reader/reader.css", import.meta.url),
    "utf8",
  );
  const tokensCss = readFileSync(
    new URL("../src/design/tokens.css", import.meta.url),
    "utf8",
  );

  it("reader is un-forked: no hex in reader.css, palette injected from THEME_TOKENS", () => {
    // bg / text / accent for each theme live only in tokens.css;
    // ReaderMode injects THEME_TOKENS (pinned against tokens.css)
    // as scoped --vp-* vars and reader.css aliases onto them.
    for (const hex of [
      "#101114", "#eceef4", "#e8b34b", // graphite
      "#ece8df", "#1d1f26", "#855c0c", // paper
      "#000000", "#ffffff", "#ffd23f", // contrast
    ]) {
      expect(tokensCss.toLowerCase()).toContain(hex);
      expect(readerCss.toLowerCase()).not.toContain(hex);
    }
    expect(readerCss).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    expect(readerCss).toContain("--reader-bg: var(--vp-color-bg)");
    const readerMode = readFileSync(
      new URL("../src/components/ReaderMode.tsx", import.meta.url),
      "utf8",
    );
    expect(readerMode).toContain("THEME_TOKENS[typography.theme]");
  });

  it("uses shared motion/spacing/safe-area tokens, transform+opacity only", () => {
    for (const token of [
      "--vp-motion-med",
      "--vp-motion-sheet",
      "--vp-gutter",
      "--vp-touch-target",
      "--vp-shadow-lift",
      "env(safe-area-inset-bottom",
      "env(safe-area-inset-top",
      "prefers-reduced-motion: reduce",
      'data-reader-motion="reduced"',
    ]) {
      expect(readerCss).toContain(token);
    }
    // No layout-property animation in reader keyframes/transitions.
    const animated = readerCss.match(/transition:[^;]+;|@keyframes[^{]+\{[^}]*\}/g) ?? [];
    for (const chunk of animated) {
      expect(chunk).not.toMatch(/\b(width|height|top|left|margin|padding)\s*:/);
    }
  });

  it("responsive breakpoints match the shared 600/840 system + short landscape", () => {
    expect(readerCss).toContain("@media (min-width: 600px)");
    expect(readerCss).toContain("@media (min-width: 840px)");
    expect(readerCss).toContain("@media (max-height: 500px)");
    expect(readerCss).toContain("@media (max-width: 340px)");
  });
});

/* ------------------------- component (SSR) -------------------------- */

describe("ReaderMode component renders", () => {
  it("song: title, section labels, bar numbers, bottom controls", () => {
    const html = renderToString(
      createElement(ReaderMode, {
        document: base({
          title: "Night Drive",
          docType: "song",
          bodyText: "[Verse 1]\nfirst bar\nsecond bar\n\n[Hook]\nsing it",
        }),
        onExit: () => {},
      }),
    );
    expect(html).toContain("Night Drive");
    expect(html).toContain("Verse 1");
    expect(html).toContain("vp-reader__bar-number");
    expect(html).toContain("Sections");
    expect(html).toContain("Play auto-scroll");
    expect(html).toContain('data-doc-type="song"');
    expect(html).toContain('data-spines="on"');
  });

  it("locked private doc: locked state, zero content leakage", () => {
    const html = renderToString(
      createElement(ReaderMode, {
        document: base({
          title: "Secret Title",
          docType: "journal",
          metadata: { private: true },
          bodyJson: "ciphertextblob",
          bodyText: "should not render",
        }),
        onExit: () => {},
      }),
    );
    expect(html).toContain("This document is locked");
    // H2/IA: copy must describe the real flow — the library path
    // never passes unlocked plaintext, so "unlock then reopen here"
    // was a dead end. Canvas-while-unlocked is the working route.
    expect(html).toContain("open it from your writing canvas");
    expect(html).toContain("while it is unlocked");
    expect(html).toContain("opening it from the library always shows this locked");
    expect(html).not.toContain("Unlock it first, then open Reader Mode");
    expect(html).not.toContain("Secret Title");
    expect(html).not.toContain("ciphertextblob");
    expect(html).not.toContain("should not render");
  });

  it("screenplay: formatted element classes; empty doc: empty state", () => {
    const script = renderToString(
      createElement(ReaderMode, {
        document: base({
          docType: "screenplay",
          bodyText: "INT. ROOM - DAY\n\nMARA\nHello there.",
        }),
        onExit: () => {},
      }),
    );
    expect(script).toContain("vp-reader__sp--character");
    expect(script).toContain("vp-reader__sp--dialogue");
    const empty = renderToString(
      createElement(ReaderMode, {
        document: base({ docType: "poem", bodyText: "" }),
        onExit: () => {},
      }),
    );
    expect(empty).toContain("Nothing to read yet");
  });
});

describe("ReaderMode accessibility surface (H2, SSR)", () => {
  it("dialog semantics, progressbar, focusable text, expanded toggles", () => {
    const html = renderToString(
      createElement(ReaderMode, {
        document: base({
          title: "Night Drive",
          docType: "song",
          bodyText: "[Verse 1]\nfirst bar\n\n[Hook]\nsing it",
        }),
        onExit: () => {},
      }),
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-label="Reader: Night Drive"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Reading progress"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Document text: Night Drive"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="vp-reader-sections-panel"');
    expect(html).toContain('aria-controls="vp-reader-type-panel"');
    expect(html).toContain('aria-label="Previous section"');
    expect(html).toContain('aria-label="Next section"');
    expect(html).toContain('aria-label="Play auto-scroll"');
  });
});
