// SmartType autocomplete (M5 / S4 phase 2) — original implementation of
// the screenwriting convention (popularized by Final Draft) where the
// editor completes character names and scene-heading parts from what the
// script already uses, so "INT. BEDR…" offers "BEDROOM" and "JA…" offers
// "JANE". Pure logic, no deps; the typing surface owns rendering the
// dropdown and applying the chosen value.
//
// Model: buildSmartTypeIndex(script) collects entries per kind with use
// counts. Character names, locations, and times of day come from the
// script itself. Scene prefixes, standard times of day, transitions, and
// character extensions are seeded with the industry vocabulary at count 0
// so a brand-new script still completes; script usage boosts ranking.
//
// Matching is prefix-first (case-insensitive), then word-prefix (a later
// word of the entry starts with the typed text: "BED" -> "MASTER
// BEDROOM"). No fuzzy matching: screenplay completion must be predictable
// while typing fast. Ranking inside a tier: use count desc, then A-Z.

import { parseSceneHeading } from "./fountain";
import type { ScreenplayElementType, ScreenplayScript } from "./fountain";

export type SmartTypeKind =
  | "character"
  | "scene_prefix"
  | "location"
  | "time_of_day"
  | "transition"
  | "character_extension";

export interface SmartTypeEntry {
  kind: SmartTypeKind;
  /** Canonical text to insert (first-seen casing from the script). */
  value: string;
  /** Times used in the script; 0 for seeded standard vocabulary. */
  count: number;
}

export interface SmartTypeIndex {
  characters: SmartTypeEntry[];
  scenePrefixes: SmartTypeEntry[];
  locations: SmartTypeEntry[];
  timesOfDay: SmartTypeEntry[];
  transitions: SmartTypeEntry[];
  characterExtensions: SmartTypeEntry[];
}

export interface SmartTypeSuggestion extends SmartTypeEntry {
  match: "prefix" | "word-prefix";
}

const STANDARD_PREFIXES = ["INT.", "EXT.", "INT./EXT.", "EST.", "I/E."];
const STANDARD_TIMES = [
  "DAY", "NIGHT", "MORNING", "AFTERNOON", "EVENING", "DUSK", "DAWN",
  "CONTINUOUS", "LATER", "MOMENTS LATER", "SAME TIME",
];
const STANDARD_TRANSITIONS = [
  "CUT TO:", "DISSOLVE TO:", "SMASH CUT TO:", "MATCH CUT TO:",
  "FADE IN:", "FADE OUT.", "FADE TO BLACK.", "WIPE TO:",
];
const STANDARD_EXTENSIONS = ["(V.O.)", "(O.S.)", "(O.C.)", "(CONT'D)"];

/** interiorExterior -> the prefix text writers type for it. */
const PREFIX_FOR: Record<string, string> = {
  INT: "INT.",
  EXT: "EXT.",
  "INT/EXT": "INT./EXT.",
  EST: "EST.",
};

class EntryBag {
  private byKey = new Map<string, SmartTypeEntry>();

  constructor(private kind: SmartTypeKind) {}

  add(value: string, increment = 1): void {
    const trimmed = value.trim();
    if (trimmed === "") return;
    const key = trimmed.toUpperCase();
    const existing = this.byKey.get(key);
    if (existing) existing.count += increment;
    else this.byKey.set(key, { kind: this.kind, value: trimmed, count: increment });
  }

  seed(values: readonly string[]): void {
    for (const value of values) {
      if (!this.byKey.has(value.toUpperCase())) {
        this.byKey.set(value.toUpperCase(), {
          kind: this.kind,
          value,
          count: 0,
        });
      }
    }
  }

  entries(): SmartTypeEntry[] {
    return [...this.byKey.values()].sort(
      (a, b) => b.count - a.count || a.value.localeCompare(b.value),
    );
  }
}

export function buildSmartTypeIndex(script: ScreenplayScript): SmartTypeIndex {
  const characters = new EntryBag("character");
  const scenePrefixes = new EntryBag("scene_prefix");
  const locations = new EntryBag("location");
  const timesOfDay = new EntryBag("time_of_day");
  const transitions = new EntryBag("transition");
  const characterExtensions = new EntryBag("character_extension");

  for (const element of script.elements) {
    switch (element.type) {
      case "character":
        characters.add(element.text);
        if (element.extension) characterExtensions.add(element.extension);
        break;
      case "scene_heading": {
        const parsed = parseSceneHeading(element.text);
        if (parsed.interiorExterior) {
          scenePrefixes.add(PREFIX_FOR[parsed.interiorExterior]);
          // A forced heading with no INT/EXT: the whole text is location.
          locations.add(parsed.location);
        } else {
          locations.add(element.text);
        }
        if (parsed.timeOfDay) timesOfDay.add(parsed.timeOfDay);
        break;
      }
      case "transition":
        transitions.add(element.text);
        break;
      default:
        break;
    }
  }

  scenePrefixes.seed(STANDARD_PREFIXES);
  timesOfDay.seed(STANDARD_TIMES);
  transitions.seed(STANDARD_TRANSITIONS);
  characterExtensions.seed(STANDARD_EXTENSIONS);

  return {
    characters: characters.entries(),
    scenePrefixes: scenePrefixes.entries(),
    locations: locations.entries(),
    timesOfDay: timesOfDay.entries(),
    transitions: transitions.entries(),
    characterExtensions: characterExtensions.entries(),
  };
}

function entriesFor(index: SmartTypeIndex, kind: SmartTypeKind): SmartTypeEntry[] {
  switch (kind) {
    case "character":
      return index.characters;
    case "scene_prefix":
      return index.scenePrefixes;
    case "location":
      return index.locations;
    case "time_of_day":
      return index.timesOfDay;
    case "transition":
      return index.transitions;
    case "character_extension":
      return index.characterExtensions;
  }
}

export interface SuggestOptions {
  /** Max suggestions (default 8). */
  limit?: number;
  /** Drop the entry that exactly equals the typed text (default true:
   *  completing "JANE" to "JANE" is noise). Set false to keep it. */
  excludeExact?: boolean;
}

/**
 * Prefix suggestions for one kind. Empty prefix returns the most-used
 * entries (dropdown-on-focus behaviour), still capped by limit.
 */
export function suggestSmartType(
  index: SmartTypeIndex,
  kind: SmartTypeKind,
  prefix: string,
  options: SuggestOptions = {},
): SmartTypeSuggestion[] {
  const limit = options.limit ?? 8;
  const excludeExact = options.excludeExact ?? true;
  const typed = prefix.trim().toUpperCase();
  const suggestions: SmartTypeSuggestion[] = [];

  for (const entry of entriesFor(index, kind)) {
    const value = entry.value.toUpperCase();
    if (excludeExact && typed !== "" && value === typed) continue;
    if (typed === "" || value.startsWith(typed)) {
      suggestions.push({ ...entry, match: "prefix" });
    } else if (value.split(/[\s/-]+/).some((word) => word.startsWith(typed))) {
      suggestions.push({ ...entry, match: "word-prefix" });
    }
  }

  const tier = (s: SmartTypeSuggestion) => (s.match === "prefix" ? 0 : 1);
  suggestions.sort(
    (a, b) =>
      tier(a) - tier(b) ||
      b.count - a.count ||
      a.value.localeCompare(b.value),
  );
  return suggestions.slice(0, Math.max(0, limit));
}

// ---------------------------------------------------------------------------
// Line-aware completion: given the element type being typed and the line
// text up to the caret, work out which stage the writer is in.
// ---------------------------------------------------------------------------

export interface LineCompletion {
  kind: SmartTypeKind;
  /** Text of the current stage the writer has typed so far. */
  typed: string;
  /** Replace lineText.slice(replaceFrom) with the chosen value. */
  replaceFrom: number;
  suggestions: SmartTypeSuggestion[];
}

const PREFIX_TYPED = /^(INT\.?\/EXT\.?|INT\/EXT|I\/E|INT|EXT|EST)[.\s]\s*/i;

/**
 * Completion for a line being typed, or null when the element type has no
 * SmartType vocabulary (action, dialogue, ...). Stages:
 * - character: name, then extension once " (" is typed.
 * - scene_heading: prefix -> location -> time of day (after " - ").
 *   A leading "." forced-heading marker is preserved (replaceFrom skips it).
 * - transition: whole line.
 */
export function suggestForLine(
  index: SmartTypeIndex,
  elementType: ScreenplayElementType,
  lineText: string,
  options: SuggestOptions = {},
): LineCompletion | null {
  if (elementType === "character") {
    const extStart = lineText.indexOf(" (");
    if (extStart !== -1) {
      const typed = lineText.slice(extStart + 1);
      return {
        kind: "character_extension",
        typed,
        replaceFrom: extStart + 1,
        suggestions: suggestSmartType(index, "character_extension", typed, options),
      };
    }
    const typed = lineText.trimStart();
    return {
      kind: "character",
      typed,
      replaceFrom: lineText.length - typed.length,
      suggestions: suggestSmartType(index, "character", typed, options),
    };
  }

  if (elementType === "transition") {
    const typed = lineText.trimStart();
    return {
      kind: "transition",
      typed,
      replaceFrom: lineText.length - typed.length,
      suggestions: suggestSmartType(index, "transition", typed, options),
    };
  }

  if (elementType === "scene_heading") {
    const forced = lineText.startsWith(".") && !/^\.\./.test(lineText);
    const body = forced ? lineText.slice(1) : lineText;
    const offset = forced ? 1 : 0;

    const prefixMatch = PREFIX_TYPED.exec(body);
    if (!prefixMatch) {
      // Still typing the prefix itself ("IN", "EXT", or nothing yet).
      // A word that cannot grow into a prefix means a forced/free heading:
      // complete it as a location instead.
      const typed = body.trimStart();
      const couldBePrefix = STANDARD_PREFIXES.some((prefix) =>
        prefix.startsWith(typed.toUpperCase()),
      );
      const kind: SmartTypeKind =
        typed === "" || couldBePrefix ? "scene_prefix" : "location";
      return {
        kind,
        typed,
        replaceFrom: offset + (body.length - typed.length),
        suggestions: suggestSmartType(index, kind, typed, options),
      };
    }

    const afterPrefix = body.slice(prefixMatch[0].length);
    const dash = afterPrefix.lastIndexOf(" - ");
    if (dash !== -1) {
      const typed = afterPrefix.slice(dash + 3);
      return {
        kind: "time_of_day",
        typed,
        replaceFrom: offset + prefixMatch[0].length + dash + 3,
        suggestions: suggestSmartType(index, "time_of_day", typed, options),
      };
    }
    return {
      kind: "location",
      typed: afterPrefix,
      replaceFrom: offset + prefixMatch[0].length,
      suggestions: suggestSmartType(index, "location", afterPrefix, options),
    };
  }

  return null;
}

/** Apply a chosen suggestion to the line text (pure string surgery). */
export function applySuggestion(
  lineText: string,
  completion: LineCompletion,
  suggestion: SmartTypeSuggestion,
): string {
  const head = lineText.slice(0, completion.replaceFrom);
  // After a scene prefix the writer expects a space before the location;
  // after a location, " - " before the time. Offer the separator so the
  // next stage starts immediately (editor may strip it if unwanted).
  const tail =
    completion.kind === "scene_prefix"
      ? " "
      : completion.kind === "location"
        ? " - "
        : "";
  return head + suggestion.value + tail;
}
