// Genre starting pads (plan §4.10): workspace + genre pack -> native
// section skeleton, kind + title only, zero sample prose, deletable,
// alphabetical with nothing pre-selected or ranked.
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StartingPadSheet } from "../src/components/StartingPadSheet";
import { GENRE_PACKS, NEUTRAL_GENRE_PACK_ID } from "../src/engine/genrePacks";
import {
  STARTING_PAD_DEFAULT_SELECTION,
  STARTING_PAD_WORKSPACES,
  StartingPadError,
  startingPadCoverage,
  startingPadOptions,
  startingPadSkeleton,
  type StartingPadWorkspace,
} from "../src/foundation/startingPads";
import { templateTextForMethod } from "../src/journal/journalDepth";

const kinds = (ws: StartingPadWorkspace, packId: string, structureId?: string) =>
  startingPadSkeleton(ws, packId, structureId).sections.map((s) => `${s.kind}:${s.title}`);

describe("sampled workspace x genre skeletons", () => {
  it("song: rap opens intro / bars / hook / bridge / outro / ad-libs", () => {
    expect(kinds("song", "rap-hip-hop")).toEqual([
      "intro:Intro",
      "verse:Verse 1",
      "hook:Hook",
      "verse:Verse 2",
      "hook:Hook (return)",
      "bridge:Breakdown",
      "outro:Outro",
      "adlibs:Ad-libs (layer)",
    ]);
  });

  it("novel: fantasy opens parts and chapters", () => {
    const sections = startingPadSkeleton("novel", "novel-fantasy").sections;
    expect(sections.map((s) => s.kind)).toEqual([
      "part", "chapter", "part", "chapter", "chapter",
    ]);
    expect(sections[0].title).toBe("Part One (home)");
  });

  it("screenplay: drama opens acts and scenes", () => {
    expect(startingPadSkeleton("screenplay", "screen-drama").sections.map((s) => s.kind))
      .toEqual(["act", "scene", "act", "scene", "act", "scene"]);
  });

  it("poem: sonnet stanzas carry ABAB CDCD EFEF GG scheme letters", () => {
    const sections = startingPadSkeleton("poem", "poetry-sonnet").sections;
    expect(sections.map((s) => s.kind)).toEqual(["stanza", "stanza", "stanza", "stanza"]);
    expect(sections.map((s) => s.scheme)).toEqual(["ABAB", "CDCD", "EFEF", "GG"]);
    expect(startingPadSkeleton("poem", "poetry-limerick").sections[0].scheme).toBe("AABBA");
    // Forms without a rhyme scheme carry no letters.
    expect(
      startingPadSkeleton("poem", "poetry-haiku-senryu").sections.every(
        (s) => s.scheme === undefined,
      ),
    ).toBe(true);
  });

  it("journal: method headings come from templateTextForMethod", () => {
    const skeleton = startingPadSkeleton("journal", "journal-gratitude");
    const headings = templateTextForMethod("gratitude")!
      .split("\n").map((line) => line.trim()).filter(Boolean);
    expect(skeleton.sections.map((s) => s.title)).toEqual(headings);
    expect(skeleton.sections.every((s) => s.kind === "notes")).toBe(true);
    expect(skeleton.structureId).toBe("journal-method:gratitude");
  });

  it("general: essay opens an outline of parts", () => {
    expect(kinds("general", "general-essay")).toEqual([
      "part:Opening", "part:Development", "part:Close",
    ]);
  });

  it("cross-workspace packs remap to native kinds, titles kept", () => {
    // Musical theatre song in a screenplay: verse/chorus/bridge -> scene.
    const screen = startingPadSkeleton("screenplay", "musical-theatre-song");
    expect(screen.sections.every((s) => ["act", "scene", "notes"].includes(s.kind))).toBe(true);
    expect(screen.sections.map((s) => s.title)).toContain("Chorus");
    // Ballad poem in a song workspace: stanza -> verse.
    const song = startingPadSkeleton("song", "poetry-ballad");
    expect(song.sections.every((s) => s.kind === "verse")).toBe(true);
  });

  it("neutral pad is one blank native section per workspace", () => {
    expect(kinds("song", NEUTRAL_GENRE_PACK_ID)).toEqual(["verse:Verse 1"]);
    expect(kinds("novel", NEUTRAL_GENRE_PACK_ID)).toEqual(["chapter:Chapter 1"]);
    expect(kinds("screenplay", NEUTRAL_GENRE_PACK_ID)).toEqual(["scene:Scene 1"]);
    expect(kinds("poem", NEUTRAL_GENRE_PACK_ID)).toEqual(["stanza:Stanza 1"]);
    expect(kinds("journal", NEUTRAL_GENRE_PACK_ID)).toEqual(["notes:Entry"]);
    expect(kinds("general", NEUTRAL_GENRE_PACK_ID)).toEqual(["part:Part 1"]);
  });

  it("alternate structures stay reachable; unknown ids throw", () => {
    const pack = GENRE_PACKS.find((p) => p.structures.length > 1)!;
    const alt = startingPadSkeleton("general", pack.id, pack.structures[1].id);
    expect(alt.structureId).toBe(pack.structures[1].id);
    expect(() => startingPadSkeleton("song", "no-such-pack")).toThrow(StartingPadError);
    expect(() => startingPadSkeleton("song", "rap-hip-hop", "nope")).toThrow(StartingPadError);
  });
});

describe("zero sample prose, deletable, all 122 packs", () => {
  it("every offered pad is titles-only: no body/purpose/example fields", () => {
    let offered = 0;
    for (const workspace of STARTING_PAD_WORKSPACES) {
      for (const option of startingPadOptions(workspace)) {
        offered += 1;
        const skeleton = startingPadSkeleton(workspace, option.packId);
        expect(skeleton.sampleProse).toBe(false);
        expect(skeleton.deletable).toBe(true);
        expect(skeleton.sections.length).toBeGreaterThan(0);
        for (const section of skeleton.sections) {
          expect(section.deletable).toBe(true);
          expect(Object.keys(section).sort()).toEqual(
            section.scheme
              ? ["deletable", "kind", "scheme", "title"]
              : ["deletable", "kind", "title"],
          );
          // A title is a heading, never a sentence of sample prose.
          expect(section.title.length).toBeLessThanOrEqual(48);
          expect(section.title).not.toMatch(/[.!?]$/);
        }
      }
    }
    expect(offered).toBeGreaterThanOrEqual(122);
  });

  it("skeletons are fresh objects; mutating one never touches the pack", () => {
    const a = startingPadSkeleton("song", "rap-hip-hop");
    (a.sections as unknown as { title: string }[])[0].title = "Changed";
    expect(startingPadSkeleton("song", "rap-hip-hop").sections[0].title).toBe("Intro");
  });

  it("coverage: every workspace offers pads, neutral included", () => {
    for (const { workspace, packCount } of startingPadCoverage()) {
      expect(packCount).toBeGreaterThan(10);
      expect(startingPadOptions(workspace).map((o) => o.packId))
        .toContain(NEUTRAL_GENRE_PACK_ID);
    }
  });
});

describe("alphabetical, none pre-selected or ranked", () => {
  it("options sort by label with no selected/default/recommended flags", () => {
    expect(STARTING_PAD_DEFAULT_SELECTION).toBeNull();
    for (const workspace of STARTING_PAD_WORKSPACES) {
      const options = startingPadOptions(workspace);
      const labels = options.map((o) => o.label);
      expect(labels).toEqual(
        [...labels].sort((a, b) =>
          a.localeCompare(b, "en", { sensitivity: "base" })),
      );
      for (const option of options) {
        expect(Object.keys(option).sort()).toEqual([
          "family", "label", "packId", "previewTitles", "structureIds",
        ]);
      }
    }
  });

  it("sheet renders ruled genre rows, nothing expanded or pressed", () => {
    const html = renderToString(
      createElement(StartingPadSheet, {
        workspace: "song",
        onPick: () => undefined,
        onClose: () => undefined,
      }),
    );
    expect(html).toContain("Starting pad");
    expect(html).toContain("Rap / hip-hop");
    expect(html).toContain("Verse 1 · Hook");
    expect(html).not.toContain("Start with this pad");
    expect(html).not.toContain('aria-expanded="true"');
    expect(html).not.toContain('aria-pressed="true"');
    // Alphabetical in the DOM: first offered label precedes Rap.
    const labels = startingPadOptions("song").map((o) => o.label);
    expect(html.indexOf(labels[0])).toBeLessThan(html.indexOf("Rap / hip-hop"));
  });
});
