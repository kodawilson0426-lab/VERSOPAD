// Beat board data (M5 / S4 phase 2) — scene cards for the corkboard /
// beat-board view: one card per scene with heading parts, page length in
// industry eighths, who is in it, and a one-line description (the scene's
// Fountain synopsis when present, else its first action line). Pure data
// + reorder logic; BeatBoard in Panels.tsx renders it and reports the
// new order through onReorder, and reorderScenes() applies an order to a
// script when the coordinator is ready to commit it.
//
// Reorder semantics: a scene block is its heading plus everything up to
// the next heading, except a trailing run of section/synopsis elements,
// which belongs to the *following* scene (an "# Act Two" heading written
// before scene 5 must stay in front of scene 5 when scene 4 moves away).
// Material before the first heading (front matter) never moves. An
// order that is not an exact permutation of the scene indexes is a
// no-op returning an unchanged copy (same guard as src/board).

import { extractScenes } from "./fountain";
import type { ScreenplayElement, ScreenplayScript } from "./fountain";

export interface BeatCard {
  /** Stable within one script version: "scene-<1-based index>". */
  id: string;
  /** 1-based scene position; the reorder currency. */
  sceneIndex: number;
  /** Explicit #number# when present, else the position as string. */
  number: string;
  heading: string;
  interiorExterior: "INT" | "EXT" | "INT/EXT" | "EST" | null;
  location: string;
  timeOfDay: string | null;
  /** Estimated start page (1-based, eighth precision). */
  pageStart: number;
  /** Estimated length in pages (eighth precision). */
  lengthPages: number;
  /** "1 3/8 pp." style label for the card. */
  lengthLabel: string;
  dialogueBlocks: number;
  characters: string[];
  /** Synopsis if the scene has one, else first action line, else null. */
  description: string | null;
  descriptionSource: "synopsis" | "action" | null;
  /** Nearest preceding depth-1 section ("Act One"), or null. */
  actLabel: string | null;
  /** Index of the heading in script.elements (jump-to target). */
  elementIndex: number;
}

const EIGHTHS = ["", "1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8"];

/** Industry page-length label: 0.125 -> "1/8 p.", 1.375 -> "1 3/8 pp." */
export function formatPageLength(pages: number): string {
  if (!Number.isFinite(pages) || pages <= 0) return "0 pp.";
  const eighths = Math.round(pages * 8);
  const whole = Math.floor(eighths / 8);
  const fraction = EIGHTHS[eighths % 8];
  const amount =
    whole === 0 ? fraction : fraction === "" ? String(whole) : `${whole} ${fraction}`;
  return `${amount} ${eighths <= 8 ? "p." : "pp."}`;
}

function truncate(text: string, max = 140): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.lastIndexOf(" ", max);
  return `${flat.slice(0, cut > 0 ? cut : max)}…`;
}

export function buildBeatCards(script: ScreenplayScript): BeatCard[] {
  const scenes = extractScenes(script);
  return scenes.map((scene, position) => {
    const end =
      scenes[position + 1]?.elementIndex ?? script.elements.length;
    let synopsis: string | null = null;
    let firstAction: string | null = null;
    for (let i = scene.elementIndex + 1; i < end; i += 1) {
      const element = script.elements[i];
      if (synopsis === null && element.type === "synopsis") {
        synopsis = element.text;
      }
      if (firstAction === null && element.type === "action") {
        firstAction = element.text;
      }
      if (synopsis !== null && firstAction !== null) break;
    }

    let actLabel: string | null = null;
    for (let i = scene.elementIndex - 1; i >= 0; i -= 1) {
      const element = script.elements[i];
      if (element.type === "section" && (element.depth ?? 1) === 1) {
        actLabel = element.text;
        break;
      }
    }

    return {
      id: `scene-${scene.index}`,
      sceneIndex: scene.index,
      number: scene.number,
      heading: scene.heading,
      interiorExterior: scene.interiorExterior,
      location: scene.location,
      timeOfDay: scene.timeOfDay,
      pageStart: scene.pageEstimate,
      lengthPages: scene.lengthPages,
      lengthLabel: formatPageLength(scene.lengthPages),
      dialogueBlocks: scene.dialogueBlocks,
      characters: scene.characters,
      description: synopsis
        ? truncate(synopsis)
        : firstAction
          ? truncate(firstAction)
          : null,
      descriptionSource: synopsis ? "synopsis" : firstAction ? "action" : null,
      actLabel,
      elementIndex: scene.elementIndex,
    };
  });
}

/** Move the card at fromIndex to toIndex (clamped). Returns a new array. */
export function moveBeatCard(
  cards: readonly BeatCard[],
  fromIndex: number,
  toIndex: number,
): BeatCard[] {
  const next = [...cards];
  if (
    !Number.isInteger(fromIndex) ||
    fromIndex < 0 ||
    fromIndex >= next.length
  ) {
    return next;
  }
  const target = Math.max(0, Math.min(next.length - 1, Math.floor(toIndex)));
  const [card] = next.splice(fromIndex, 1);
  next.splice(target, 0, card);
  return next;
}

function isScenePermutation(
  sceneIndexes: readonly number[],
  ordered: readonly number[],
): boolean {
  if (sceneIndexes.length !== ordered.length) return false;
  const seen = new Set(sceneIndexes);
  if (seen.size !== sceneIndexes.length) return false;
  return ordered.every((index) => seen.has(index)) &&
    new Set(ordered).size === ordered.length;
}

/**
 * Cards in the given scene-index order. Not an exact permutation of the
 * cards' scene indexes -> unchanged copy (never drops/duplicates a card).
 */
export function reorderBeatCards(
  cards: readonly BeatCard[],
  orderedSceneIndexes: readonly number[],
): BeatCard[] {
  if (!isScenePermutation(cards.map((c) => c.sceneIndex), orderedSceneIndexes)) {
    return [...cards];
  }
  const byIndex = new Map(cards.map((card) => [card.sceneIndex, card]));
  return orderedSceneIndexes.map((index) => byIndex.get(index) as BeatCard);
}

/**
 * Apply a scene order to the script itself (new script; input untouched).
 * Front matter stays put; trailing section/synopsis runs travel with the
 * following scene (see header). Invalid order -> unchanged copy.
 */
export function reorderScenes(
  script: ScreenplayScript,
  orderedSceneIndexes: readonly number[],
): ScreenplayScript {
  const headingIndexes = script.elements
    .map((element, index) => (element.type === "scene_heading" ? index : -1))
    .filter((index) => index >= 0);
  const sceneIndexes = headingIndexes.map((_, position) => position + 1);
  if (!isScenePermutation(sceneIndexes, orderedSceneIndexes)) {
    return { titlePage: [...script.titlePage], elements: [...script.elements] };
  }

  const preamble: ScreenplayElement[] = script.elements.slice(
    0,
    headingIndexes[0] ?? script.elements.length,
  );
  const blocks = new Map<number, ScreenplayElement[]>();
  headingIndexes.forEach((start, position) => {
    const end = headingIndexes[position + 1] ?? script.elements.length;
    blocks.set(position + 1, script.elements.slice(start, end));
  });

  // Detach each block's trailing section/synopsis run onto the next
  // block's head (act headings introduce what follows, not what precedes).
  for (let position = 0; position < headingIndexes.length - 1; position += 1) {
    const block = blocks.get(position + 1) as ScreenplayElement[];
    const nextBlock = blocks.get(position + 2) as ScreenplayElement[];
    let cut = block.length;
    while (
      cut > 1 &&
      (block[cut - 1].type === "section" || block[cut - 1].type === "synopsis")
    ) {
      cut -= 1;
    }
    if (cut < block.length) {
      const trailing = block.splice(cut);
      nextBlock.unshift(...trailing);
    }
  }

  const elements = [...preamble];
  for (const sceneIndex of orderedSceneIndexes) {
    elements.push(...(blocks.get(sceneIndex) as ScreenplayElement[]));
  }
  return { titlePage: [...script.titlePage], elements };
}
