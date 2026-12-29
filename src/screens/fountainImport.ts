/*
 * Fountain import (wave 11 split): .fountain text -> screenplay
 * document fields. Separate module so the Fountain parser stays out
 * of the library's initial JS; LibraryScreen dynamic-imports this
 * only when a .fountain file is actually picked.
 */
import { parseFountain } from "../screenplay/fountain";
import { toVersoPadDocument } from "../screenplay/verso";
import { assertImportableText } from "../export";
import type { WiringMetadata } from "./libraryWiring";

export interface FountainImport {
  title: string;
  bodyJson: string;
  bodyText: string;
  metadata: WiringMetadata;
}

/**
 * .fountain text → screenplay document fields via the S4 mapping.
 * Malformed input (empty, binary, wrong encoding, oversize, or no
 * screenplay content at all) throws a user-readable error before any
 * document is created — the same gate every other import path uses.
 */
export function fountainImportDocument(
  name: string,
  text: string,
  idFactory: () => string,
): FountainImport {
  const clean = assertImportableText(name, text);
  if (clean.trim() === "") {
    throw new Error("That file is empty, so there is nothing to import.");
  }
  const script = parseFountain(clean);
  const hasContent = script.titlePage.length > 0 ||
    script.elements.some((element) => element.text.trim() !== "");
  if (!hasContent) {
    throw new Error(
      "That Fountain file contains no screenplay content VersoPad can import.",
    );
  }
  const fallback = name
    .replace(/\.[^.\\/]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();
  const doc = toVersoPadDocument(script, { idFactory });
  return {
    title:
      doc.title === "Untitled screenplay" && fallback
        ? fallback.slice(0, 500)
        : doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    metadata: doc.metadata as WiringMetadata,
  };
}

