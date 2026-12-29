// VersoPad wave6 lane6 — keyboard shortcut registry for Help.
//
// One plain-language source of truth for "what keys do what", so the
// Help sheet, command-palette hints, and any future custom-shortcut
// settings all read the same list instead of each screen hard-coding
// its own strings. Pure logic: no DOM listeners, no storage, no UI.
// Screens still own their key handlers; this module describes them,
// formats them for people, matches events against them, and detects
// when two actions would fight over the same keys.
//
// Plain labels first: every definition carries a short human label
// ("Open all commands") and bindings format as words a writer can
// read aloud — "Ctrl + K", "Command + K" on a Mac, "Ctrl or
// Command + K" when the platform is unknown — never bare symbols
// like ⌘K. `spokenShortcutLabel` gives the screen-reader form
// ("Control plus K"); `ariaKeyShortcuts` gives the aria-keyshortcuts
// attribute value.
//
// Bindings: one chord (modifiers + one key), written "Mod+K",
// "Shift+Enter", "Escape", or as an object. "Mod" means Ctrl on
// Windows/Linux/Android and Command on macOS — it matches EITHER
// Ctrl or Meta, which is how the app's handlers are written
// (event.ctrlKey || event.metaKey). That has a conflict-detection
// consequence: Mod+K conflicts with a plain Ctrl+K AND with a plain
// Meta+K in an overlapping scope, because on some platform they are
// the same physical chord. Mod may not be combined with Ctrl/Meta.
//
// Scopes keep layered UI honest: Escape closing a dialog and Escape
// leaving a presentation are not a conflict, because only one layer
// owns the key at a time. "global" overlaps every scope, and a
// nested scope ("canvas/editor") overlaps its parent ("canvas").
// Two different actions conflict only when a binding matches AND
// their scopes overlap. Alternate bindings for the SAME action
// (redo on Mod+Y and Shift+Mod+Z) live on one definition and never
// conflict with each other.
//
// Normalization notes: letter case in a binding string is not Shift
// ("K" is the K key; write "Shift+K" for the chord). For symbol keys
// ("?", "+") Shift is implied by the character itself on most
// layouts, so it is dropped during normalization — "?" and "Shift+?"
// are the same binding and do conflict. Write "+" as "Plus" in a
// binding string ("Mod+Plus").

export type ShortcutPlatform =
  | "windows"
  | "mac"
  | "linux"
  | "android"
  | "unknown";

/** Known scopes; custom scopes may nest with "/" (e.g. "canvas/editor"). */
export type KnownShortcutScope =
  | "global"
  | "library"
  | "canvas"
  | "editor"
  | "dialog"
  | "command-palette"
  | "presentation"
  | "search-replace"
  | "inbox"
  | "tools";

export type ShortcutScope = KnownShortcutScope | (string & {});

/** Plain-language "where this works" for each known scope. */
export const SHORTCUT_SCOPE_LABELS: Readonly<
  Record<KnownShortcutScope, string>
> = {
  global: "Anywhere in VersoPad",
  library: "In your library",
  canvas: "While writing",
  editor: "In the writing area",
  dialog: "In an open panel",
  "command-palette": "In the all-commands list",
  presentation: "While presenting",
  "search-replace": "In search and replace",
  inbox: "In the ideas inbox",
  tools: "In the tools tabs",
};

/** Help groups, in display order, with plain headings. */
export const SHORTCUT_GROUPS: ReadonlyArray<{
  id: string;
  label: string;
}> = [
  { id: "getting-around", label: "Getting around" },
  { id: "writing", label: "Writing" },
  { id: "command-list", label: "The all-commands list" },
  { id: "finding-and-fixing", label: "Finding and fixing" },
  { id: "capturing", label: "Capturing ideas" },
  { id: "reading-and-presenting", label: "Reading and presenting" },
];

export interface ShortcutBindingInput {
  key: string;
  /** Ctrl on Windows/Linux/Android, Command on macOS (matches either). */
  mod?: boolean;
  ctrl?: boolean;
  meta?: boolean;
  alt?: boolean;
  shift?: boolean;
}

export type ShortcutBindingLike = string | ShortcutBindingInput;

/** A validated, canonical chord. `key` is a KeyboardEvent.key value
 *  ("k", "Escape", "ArrowDown", " " for Space). */
export interface ShortcutBinding {
  readonly key: string;
  readonly mod: boolean;
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
}

export interface ShortcutDefinitionInput {
  /** Stable dotted/kebab id, e.g. "palette.open". */
  id: string;
  /** Short plain-language action label, e.g. "Open all commands". */
  label: string;
  /** Optional one-sentence plain explanation for Help. */
  description?: string | null;
  scope: ShortcutScope;
  /** Help group id (see SHORTCUT_GROUPS; custom ids are allowed). */
  group: string;
  /** One chord, or several alternate chords for the same action. */
  bindings: ShortcutBindingLike | readonly ShortcutBindingLike[];
}

export interface ShortcutDefinition {
  readonly id: string;
  readonly label: string;
  readonly description: string | null;
  readonly scope: string;
  readonly group: string;
  readonly bindings: readonly ShortcutBinding[];
}

/** The slice of a keyboard event matching needs (KeyboardEvent fits). */
export interface ShortcutEventLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

export type ShortcutErrorCode =
  | "invalid-id"
  | "invalid-label"
  | "invalid-scope"
  | "invalid-group"
  | "invalid-binding"
  | "duplicate-id"
  | "conflict";

export class ShortcutError extends Error {
  readonly code: ShortcutErrorCode;
  readonly conflicts: readonly ShortcutConflict[];
  constructor(
    code: ShortcutErrorCode,
    message: string,
    conflicts: readonly ShortcutConflict[] = [],
  ) {
    super(message);
    this.name = "ShortcutError";
    this.code = code;
    this.conflicts = conflicts;
  }
}

export interface ShortcutConflict {
  kind: "binding" | "duplicate-id";
  /** Canonical binding string ("Mod+K"), or null for duplicate ids. */
  binding: string | null;
  /** Plain label for the contested keys, e.g. "Ctrl or Command + K". */
  plainLabel: string | null;
  shortcutIds: readonly [string, string];
  labels: readonly [string, string];
  scopes: readonly [string, string];
  /** One plain sentence naming both actions, safe to show in Help. */
  message: string;
}

/* ------------------------------------------------------------------ */
/* Key names                                                           */
/* ------------------------------------------------------------------ */

const KEY_ALIASES: Readonly<Record<string, string>> = {
  esc: "Escape",
  escape: "Escape",
  enter: "Enter",
  return: "Enter",
  space: " ",
  spacebar: " ",
  tab: "Tab",
  backspace: "Backspace",
  delete: "Delete",
  del: "Delete",
  insert: "Insert",
  home: "Home",
  end: "End",
  pageup: "PageUp",
  pagedown: "PageDown",
  arrowup: "ArrowUp",
  up: "ArrowUp",
  arrowdown: "ArrowDown",
  down: "ArrowDown",
  arrowleft: "ArrowLeft",
  left: "ArrowLeft",
  arrowright: "ArrowRight",
  right: "ArrowRight",
  plus: "+",
  minus: "-",
  comma: ",",
  period: ".",
  slash: "/",
  backslash: "\\",
  semicolon: ";",
  quote: "'",
  backquote: "`",
  bracketleft: "[",
  bracketright: "]",
};

const NAMED_KEYS = new Set([
  "Escape", "Enter", "Tab", "Backspace", "Delete", "Insert",
  "Home", "End", "PageUp", "PageDown",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`),
]);

const MODIFIER_KEYS = new Set([
  "control", "ctrl", "meta", "command", "cmd", "alt", "option",
  "shift", "mod", "super", "win", "windows",
]);

function canonicalKey(raw: string): string | null {
  if (raw === " ") return " ";
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const lower = trimmed.toLowerCase();
  if (MODIFIER_KEYS.has(lower)) return null;
  const alias = KEY_ALIASES[lower];
  if (alias !== undefined) return alias;
  if (/^f([1-9]|1[0-2])$/.test(lower)) return lower.toUpperCase();
  if ([...trimmed].length === 1) {
    return /[a-z]/i.test(trimmed) ? lower : trimmed;
  }
  // A named key typed with its exact KeyboardEvent.key casing.
  if (NAMED_KEYS.has(trimmed)) return trimmed;
  return null;
}

function isSymbolKey(key: string): boolean {
  return key.length === 1 && !/[a-z0-9]/.test(key);
}

/* ------------------------------------------------------------------ */
/* Parsing / normalization                                             */
/* ------------------------------------------------------------------ */

const MODIFIER_WORDS: Readonly<
  Record<string, "mod" | "ctrl" | "meta" | "alt" | "shift">
> = {
  mod: "mod",
  ctrl: "ctrl",
  control: "ctrl",
  meta: "meta",
  cmd: "meta",
  command: "meta",
  super: "meta",
  win: "meta",
  windows: "meta",
  alt: "alt",
  option: "alt",
  opt: "alt",
  shift: "shift",
};

function finishBinding(parts: {
  key: string;
  mod: boolean;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
}): ShortcutBinding {
  if (parts.mod && (parts.ctrl || parts.meta)) {
    throw new ShortcutError(
      "invalid-binding",
      "A shortcut cannot combine Mod with Ctrl or Command: Mod already means Ctrl or Command, depending on the device.",
    );
  }
  return Object.freeze({
    ...parts,
    // Shift is implied by a symbol character itself ("?" needs it on
    // most layouts), so it carries no extra meaning there.
    shift: isSymbolKey(parts.key) ? false : parts.shift,
  });
}

/**
 * Parse "Mod+Shift+K", "Escape", "Shift+Enter" (modifier order and
 * casing do not matter) or an object into a canonical binding.
 * Throws ShortcutError on anything that is not one clear chord.
 */
export function parseShortcutBinding(
  input: ShortcutBindingLike,
): ShortcutBinding {
  if (typeof input !== "string") {
    if (!input || typeof input.key !== "string") {
      throw new ShortcutError(
        "invalid-binding",
        "A shortcut needs a key, for example \"Mod+K\" or \"Escape\".",
      );
    }
    const key = canonicalKey(input.key);
    if (key === null) {
      throw new ShortcutError(
        "invalid-binding",
        `"${input.key}" is not a key a shortcut can use on its own.`,
      );
    }
    return finishBinding({
      key,
      mod: input.mod === true,
      ctrl: input.ctrl === true,
      meta: input.meta === true,
      alt: input.alt === true,
      shift: input.shift === true,
    });
  }

  const text = input.trim();
  if (text === "") {
    throw new ShortcutError(
      "invalid-binding",
      "A shortcut needs a key, for example \"Mod+K\" or \"Escape\".",
    );
  }
  const parts = text.split("+").map((part) => part.trim());
  if (parts.some((part) => part === "")) {
    throw new ShortcutError(
      "invalid-binding",
      `"${input}" is not a clear shortcut. Write the plus key as "Plus", for example "Mod+Plus".`,
    );
  }
  const flags = { mod: false, ctrl: false, meta: false, alt: false, shift: false };
  let key: string | null = null;
  for (const part of parts) {
    const modifier = MODIFIER_WORDS[part.toLowerCase()];
    if (modifier !== undefined) {
      if (flags[modifier]) {
        throw new ShortcutError(
          "invalid-binding",
          `"${input}" repeats the ${part} key. Each modifier can appear once.`,
        );
      }
      flags[modifier] = true;
      continue;
    }
    if (key !== null) {
      throw new ShortcutError(
        "invalid-binding",
        `"${input}" names two keys (${key} and ${part}). A shortcut is modifiers plus one key.`,
      );
    }
    key = canonicalKey(part);
    if (key === null) {
      throw new ShortcutError(
        "invalid-binding",
        `"${part}" is not a key a shortcut can use on its own.`,
      );
    }
  }
  if (key === null) {
    throw new ShortcutError(
      "invalid-binding",
      `"${input}" is only modifier keys. Add the key it acts on, for example "Mod+K".`,
    );
  }
  return finishBinding({ key, ...flags });
}

/** Canonical machine string, e.g. "Mod+Shift+Z", "Escape", "Space". */
export function shortcutBindingId(binding: ShortcutBindingLike): string {
  const b = parseShortcutBinding(binding);
  const parts: string[] = [];
  if (b.mod) parts.push("Mod");
  if (b.ctrl) parts.push("Ctrl");
  if (b.meta) parts.push("Meta");
  if (b.alt) parts.push("Alt");
  if (b.shift) parts.push("Shift");
  parts.push(b.key === " " ? "Space" : b.key.length === 1 ? b.key.toUpperCase() : b.key);
  return parts.join("+");
}

function bindingsEqual(a: ShortcutBinding, b: ShortcutBinding): boolean {
  return (
    a.key === b.key &&
    a.mod === b.mod &&
    a.ctrl === b.ctrl &&
    a.meta === b.meta &&
    a.alt === b.alt &&
    a.shift === b.shift
  );
}

/**
 * The concrete chords a binding can mean. Mod expands to Ctrl and
 * Meta, which is what makes Mod+K collide with either one alone.
 */
function concreteVariants(binding: ShortcutBinding): ShortcutBinding[] {
  if (!binding.mod) return [binding];
  return [
    Object.freeze({ ...binding, mod: false, ctrl: true }),
    Object.freeze({ ...binding, mod: false, meta: true }),
  ];
}

export function shortcutBindingsOverlap(
  a: ShortcutBindingLike,
  b: ShortcutBindingLike,
): boolean {
  const left = concreteVariants(parseShortcutBinding(a));
  const right = concreteVariants(parseShortcutBinding(b));
  return left.some((l) => right.some((r) => bindingsEqual(l, r)));
}

/* ------------------------------------------------------------------ */
/* Plain labels                                                        */
/* ------------------------------------------------------------------ */

const PLAIN_KEY_LABELS: Readonly<Record<string, string>> = {
  " ": "Space",
  Escape: "Escape",
  Enter: "Enter",
  Tab: "Tab",
  Backspace: "Backspace",
  Delete: "Delete",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "Page Up",
  PageDown: "Page Down",
  ArrowUp: "Up arrow",
  ArrowDown: "Down arrow",
  ArrowLeft: "Left arrow",
  ArrowRight: "Right arrow",
  "+": "Plus",
};

export function plainKeyLabel(key: string): string {
  const canonical = canonicalKey(key) ?? key;
  const named = PLAIN_KEY_LABELS[canonical];
  if (named !== undefined) return named;
  return canonical.length === 1 ? canonical.toUpperCase() : canonical;
}

function modifierLabels(
  binding: ShortcutBinding,
  platform: ShortcutPlatform,
  spoken: boolean,
): string[] {
  const labels: string[] = [];
  if (binding.mod) {
    if (platform === "mac") labels.push("Command");
    else if (platform === "unknown") {
      labels.push(spoken ? "Control or Command" : "Ctrl or Command");
    } else labels.push(spoken ? "Control" : "Ctrl");
  }
  if (binding.ctrl) labels.push(spoken ? "Control" : "Ctrl");
  if (binding.meta) {
    if (platform === "mac") labels.push("Command");
    else if (platform === "windows") labels.push("Windows");
    else labels.push("Meta");
  }
  if (binding.alt) labels.push(platform === "mac" ? "Option" : "Alt");
  if (binding.shift) labels.push("Shift");
  return labels;
}

/** "Ctrl + K" / "Command + K" / "Ctrl or Command + K" / "Escape". */
export function formatShortcut(
  binding: ShortcutBindingLike,
  platform: ShortcutPlatform = "unknown",
): string {
  const b = parseShortcutBinding(binding);
  return [...modifierLabels(b, platform, false), plainKeyLabel(b.key)].join(" + ");
}

/** Screen-reader form: "Control plus K", "Down arrow". */
export function spokenShortcutLabel(
  binding: ShortcutBindingLike,
  platform: ShortcutPlatform = "unknown",
): string {
  const b = parseShortcutBinding(binding);
  const key = b.key === "+" ? "the plus key" : plainKeyLabel(b.key);
  return [...modifierLabels(b, platform, true), key].join(" plus ");
}

/**
 * Value for aria-keyshortcuts. Mod with an unknown platform lists
 * both real chords, space-separated, as the attribute allows.
 */
export function ariaKeyShortcuts(
  binding: ShortcutBindingLike,
  platform: ShortcutPlatform = "unknown",
): string {
  const b = parseShortcutBinding(binding);
  const key = b.key === " " ? "Space" : b.key.length === 1 ? b.key.toUpperCase() : b.key;
  const render = (primary: string | null): string => {
    const parts: string[] = [];
    if (primary !== null) parts.push(primary);
    if (b.ctrl) parts.push("Control");
    if (b.meta) parts.push("Meta");
    if (b.alt) parts.push("Alt");
    if (b.shift) parts.push("Shift");
    parts.push(key);
    return parts.join("+");
  };
  if (!b.mod) return render(null);
  if (platform === "mac") return render("Meta");
  if (platform === "unknown") return `${render("Control")} ${render("Meta")}`;
  return render("Control");
}

/** All alternate chords for one action, e.g. "Ctrl + Y or Ctrl + Shift + Z". */
export function formatShortcutDefinition(
  definition: ShortcutDefinition,
  platform: ShortcutPlatform = "unknown",
): string {
  return definition.bindings
    .map((binding) => formatShortcut(binding, platform))
    .join(" or ");
}

export function shortcutScopeLabel(scope: string): string {
  const known = (SHORTCUT_SCOPE_LABELS as Record<string, string>)[scope];
  if (known !== undefined) return known;
  const leaf = scope.split("/").pop() ?? scope;
  const words = leaf.replace(/[-_]+/g, " ").trim();
  return words === ""
    ? "In VersoPad"
    : `In ${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

export function shortcutGroupLabel(group: string): string {
  const known = SHORTCUT_GROUPS.find((entry) => entry.id === group);
  if (known) return known.label;
  const words = group.replace(/[-_]+/g, " ").trim();
  return words === ""
    ? "More shortcuts"
    : words.charAt(0).toUpperCase() + words.slice(1);
}

/* ------------------------------------------------------------------ */
/* Definitions                                                         */
/* ------------------------------------------------------------------ */

const ID_PATTERN = /^[a-z][a-z0-9]*(?:[-.][a-z0-9]+)*$/;
const SCOPE_PATTERN = /^[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)*$/;
const MAX_LABEL_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 240;

function cleanPlainText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (cleaned === "" || cleaned.length > max) return null;
  return cleaned;
}

/** Validate + normalize one definition. Throws ShortcutError. */
export function normalizeShortcutDefinition(
  input: ShortcutDefinitionInput,
): ShortcutDefinition {
  if (!input || typeof input.id !== "string" || !ID_PATTERN.test(input.id)) {
    throw new ShortcutError(
      "invalid-id",
      "A shortcut id must be lowercase words joined by dashes or dots, for example \"palette.open\".",
    );
  }
  const label = cleanPlainText(input.label, MAX_LABEL_LENGTH);
  if (label === null) {
    throw new ShortcutError(
      "invalid-label",
      `Shortcut "${input.id}" needs a short plain label (up to ${MAX_LABEL_LENGTH} characters), for example "Open all commands".`,
    );
  }
  const description =
    input.description === undefined || input.description === null
      ? null
      : cleanPlainText(input.description, MAX_DESCRIPTION_LENGTH);
  if (
    input.description !== undefined &&
    input.description !== null &&
    description === null
  ) {
    throw new ShortcutError(
      "invalid-label",
      `Shortcut "${input.id}" has an empty or over-long description (up to ${MAX_DESCRIPTION_LENGTH} characters).`,
    );
  }
  if (typeof input.scope !== "string" || !SCOPE_PATTERN.test(input.scope)) {
    throw new ShortcutError(
      "invalid-scope",
      `Shortcut "${input.id}" needs a scope such as "global", "editor", or "canvas/editor".`,
    );
  }
  if (typeof input.group !== "string" || !ID_PATTERN.test(input.group)) {
    throw new ShortcutError(
      "invalid-group",
      `Shortcut "${input.id}" needs a help group such as "writing".`,
    );
  }
  const rawBindings = Array.isArray(input.bindings)
    ? input.bindings
    : [input.bindings];
  if (rawBindings.length === 0) {
    throw new ShortcutError(
      "invalid-binding",
      `Shortcut "${input.id}" needs at least one key combination.`,
    );
  }
  const bindings: ShortcutBinding[] = [];
  for (const raw of rawBindings) {
    const parsed = parseShortcutBinding(raw);
    // The same chord listed twice for one action is one binding.
    if (!bindings.some((existing) => bindingsEqual(existing, parsed))) {
      bindings.push(parsed);
    }
  }
  return Object.freeze({
    id: input.id,
    label,
    description,
    scope: input.scope,
    group: input.group,
    bindings: Object.freeze(bindings),
  });
}

/* ------------------------------------------------------------------ */
/* Conflict detection                                                  */
/* ------------------------------------------------------------------ */

/**
 * Do two scopes ever own the keyboard at the same time? "global"
 * overlaps everything; "canvas" overlaps "canvas/editor". Sibling
 * scopes ("dialog" vs "presentation") are separate layers.
 */
export function shortcutScopesOverlap(a: string, b: string): boolean {
  if (a === b) return true;
  if (a === "global" || b === "global") return true;
  return a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
}

function lowerFirst(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function conflictBetween(
  a: ShortcutDefinition,
  b: ShortcutDefinition,
): ShortcutConflict[] {
  const conflicts: ShortcutConflict[] = [];
  if (a.id === b.id) {
    conflicts.push({
      kind: "duplicate-id",
      binding: null,
      plainLabel: null,
      shortcutIds: [a.id, b.id],
      labels: [a.label, b.label],
      scopes: [a.scope, b.scope],
      message: `Two shortcuts share the id "${a.id}" ("${a.label}" and "${b.label}"). Give each action its own id.`,
    });
    return conflicts;
  }
  if (!shortcutScopesOverlap(a.scope, b.scope)) return conflicts;
  const seen = new Set<string>();
  for (const left of a.bindings) {
    for (const right of b.bindings) {
      if (!shortcutBindingsOverlap(left, right)) continue;
      // Report the more specific chord: if one side is Mod and the
      // other names Ctrl/Meta, the named one is the real collision.
      const contested = left.mod && !right.mod ? right : left;
      const bindingId = shortcutBindingId(contested);
      if (seen.has(bindingId)) continue;
      seen.add(bindingId);
      const plainLabel = formatShortcut(contested);
      conflicts.push({
        kind: "binding",
        binding: bindingId,
        plainLabel,
        shortcutIds: [a.id, b.id],
        labels: [a.label, b.label],
        scopes: [a.scope, b.scope],
        message:
          `${plainLabel} is used for both "${a.label}" ` +
          `(${lowerFirst(shortcutScopeLabel(a.scope))}) and "${b.label}" ` +
          `(${lowerFirst(shortcutScopeLabel(b.scope))}). ` +
          "One of them needs different keys.",
      });
    }
  }
  return conflicts;
}

/**
 * Every conflict in a set of definitions, in a stable order.
 * Alternate bindings on the same definition never conflict.
 */
export function findShortcutConflicts(
  definitions: readonly ShortcutDefinitionInput[],
): ShortcutConflict[] {
  const normalized = definitions.map(normalizeShortcutDefinition);
  const conflicts: ShortcutConflict[] = [];
  for (let i = 0; i < normalized.length; i += 1) {
    for (let j = i + 1; j < normalized.length; j += 1) {
      conflicts.push(...conflictBetween(normalized[i], normalized[j]));
    }
  }
  return conflicts.sort(
    (x, y) =>
      x.kind.localeCompare(y.kind) ||
      (x.binding ?? "").localeCompare(y.binding ?? "") ||
      x.shortcutIds[0].localeCompare(y.shortcutIds[0]) ||
      x.shortcutIds[1].localeCompare(y.shortcutIds[1]),
  );
}

/** Conflicts one candidate would introduce into an existing set. */
export function checkShortcutConflicts(
  candidate: ShortcutDefinitionInput,
  existing: readonly ShortcutDefinitionInput[],
): ShortcutConflict[] {
  const normalizedCandidate = normalizeShortcutDefinition(candidate);
  return existing.flatMap((entry) =>
    conflictBetween(normalizedCandidate, normalizeShortcutDefinition(entry)),
  );
}

/* ------------------------------------------------------------------ */
/* Event matching                                                      */
/* ------------------------------------------------------------------ */

/**
 * The chord an event represents, or null for a lone modifier,
 * dead key, or unidentified key. Ctrl+Meta together stays Ctrl+Meta
 * (it is not Mod, which means either one alone).
 */
export function shortcutBindingFromEvent(
  event: ShortcutEventLike,
): ShortcutBinding | null {
  if (!event || typeof event.key !== "string") return null;
  if (event.key === "Dead" || event.key === "Unidentified") return null;
  const key = canonicalKey(event.key);
  if (key === null) return null;
  return finishBinding({
    key,
    mod: false,
    ctrl: event.ctrlKey === true,
    meta: event.metaKey === true,
    alt: event.altKey === true,
    shift: event.shiftKey === true,
  });
}

/**
 * Exact-chord match: extra modifiers do not match (Shift+Ctrl+K is
 * not Mod+K), except that Mod accepts Ctrl or Meta. Symbol keys
 * ignore Shift, matching normalization.
 */
export function matchesShortcut(
  binding: ShortcutBindingLike,
  event: ShortcutEventLike,
): boolean {
  const wanted = parseShortcutBinding(binding);
  const pressed = shortcutBindingFromEvent(event);
  if (pressed === null || pressed.key !== wanted.key) return false;
  if (pressed.alt !== wanted.alt) return false;
  if (!isSymbolKey(wanted.key) && pressed.shift !== wanted.shift) return false;
  if (wanted.mod) return pressed.ctrl || pressed.meta;
  return pressed.ctrl === wanted.ctrl && pressed.meta === wanted.meta;
}

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

export interface ShortcutListFilter {
  /** Only shortcuts usable in this scope (global ones included). */
  scope?: string;
  group?: string;
  /** Plain search over label, description, scope, and key labels. */
  query?: string;
}

export interface ShortcutHelpItem {
  id: string;
  label: string;
  description: string | null;
  scope: string;
  scopeLabel: string;
  /** "Ctrl + K" (alternates joined with "or"). */
  keysLabel: string;
  /** "Control plus K" for screen readers. */
  spokenLabel: string;
  ariaKeyShortcuts: string;
}

export interface ShortcutHelpGroup {
  id: string;
  label: string;
  items: ShortcutHelpItem[];
}

function foldSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function matchesQuery(
  definition: ShortcutDefinition,
  query: string,
): boolean {
  const terms = foldSearchText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = foldSearchText(
    [
      definition.label,
      definition.description ?? "",
      shortcutScopeLabel(definition.scope),
      shortcutGroupLabel(definition.group),
      ...definition.bindings.flatMap((binding) => [
        formatShortcut(binding),
        formatShortcut(binding, "mac"),
        shortcutBindingId(binding),
      ]),
    ].join(" "),
  );
  return terms.every((term) => haystack.includes(term));
}

/** Group definitions for a Help sheet, in SHORTCUT_GROUPS order. */
export function groupShortcutsForHelp(
  definitions: readonly ShortcutDefinition[],
  platform: ShortcutPlatform = "unknown",
): ShortcutHelpGroup[] {
  const order = new Map(SHORTCUT_GROUPS.map((group, index) => [group.id, index]));
  const byGroup = new Map<string, ShortcutDefinition[]>();
  for (const definition of definitions) {
    const list = byGroup.get(definition.group) ?? [];
    list.push(definition);
    byGroup.set(definition.group, list);
  }
  return [...byGroup.entries()]
    .sort(
      ([a], [b]) =>
        (order.get(a) ?? Number.MAX_SAFE_INTEGER) -
          (order.get(b) ?? Number.MAX_SAFE_INTEGER) ||
        a.localeCompare(b),
    )
    .map(([id, items]) => ({
      id,
      label: shortcutGroupLabel(id),
      items: items.map((definition) => ({
        id: definition.id,
        label: definition.label,
        description: definition.description,
        scope: definition.scope,
        scopeLabel: shortcutScopeLabel(definition.scope),
        keysLabel: formatShortcutDefinition(definition, platform),
        spokenLabel: definition.bindings
          .map((binding) => spokenShortcutLabel(binding, platform))
          .join(", or "),
        ariaKeyShortcuts: definition.bindings
          .map((binding) => ariaKeyShortcuts(binding, platform))
          .join(" "),
      })),
    }));
}

export class ShortcutRegistry {
  readonly #definitions = new Map<string, ShortcutDefinition>();
  readonly #allowConflicts: boolean;

  constructor(
    definitions: readonly ShortcutDefinitionInput[] = [],
    options: { allowConflicts?: boolean } = {},
  ) {
    this.#allowConflicts = options.allowConflicts === true;
    for (const definition of definitions) this.register(definition);
  }

  get size(): number {
    return this.#definitions.size;
  }

  has(id: string): boolean {
    return this.#definitions.has(id);
  }

  get(id: string): ShortcutDefinition | null {
    return this.#definitions.get(id) ?? null;
  }

  /**
   * Add one shortcut. Throws ShortcutError on a duplicate id or a
   * binding conflict, unless `replace` (same id) or `allowConflicts`
   * is set — a registry that knowingly holds conflicts can still
   * report them via conflicts() for a settings screen to resolve.
   */
  register(
    input: ShortcutDefinitionInput,
    options: { replace?: boolean; allowConflicts?: boolean } = {},
  ): ShortcutDefinition {
    const definition = normalizeShortcutDefinition(input);
    const existing = [...this.#definitions.values()];
    const duplicate = this.#definitions.has(definition.id);
    if (duplicate && options.replace !== true) {
      throw new ShortcutError(
        "duplicate-id",
        `A shortcut with the id "${definition.id}" is already registered.`,
      );
    }
    const others = existing.filter((entry) => entry.id !== definition.id);
    const conflicts = others.flatMap((entry) =>
      conflictBetween(definition, entry),
    );
    if (
      conflicts.length > 0 &&
      options.allowConflicts !== true &&
      !this.#allowConflicts
    ) {
      throw new ShortcutError(
        "conflict",
        conflicts.map((conflict) => conflict.message).join(" "),
        conflicts,
      );
    }
    this.#definitions.set(definition.id, definition);
    return definition;
  }

  unregister(id: string): boolean {
    return this.#definitions.delete(id);
  }

  clear(): void {
    this.#definitions.clear();
  }

  list(filter: ShortcutListFilter = {}): ShortcutDefinition[] {
    return [...this.#definitions.values()].filter((definition) => {
      if (
        filter.scope !== undefined &&
        !shortcutScopesOverlap(definition.scope, filter.scope)
      ) {
        return false;
      }
      if (filter.group !== undefined && definition.group !== filter.group) {
        return false;
      }
      if (filter.query !== undefined && !matchesQuery(definition, filter.query)) {
        return false;
      }
      return true;
    });
  }

  conflicts(): ShortcutConflict[] {
    return findShortcutConflicts([...this.#definitions.values()]);
  }

  /**
   * Definitions whose chord the event presses, most specific scope
   * first (a dialog's Escape beats a global Escape), then in
   * registration order. Pass the active scopes to limit the search;
   * global shortcuts always count as active.
   */
  findForEvent(
    event: ShortcutEventLike,
    activeScopes?: readonly string[],
  ): ShortcutDefinition[] {
    const specificity = (scope: string): number =>
      scope === "global" ? 0 : scope.split("/").length;
    return [...this.#definitions.values()]
      .map((definition, index) => ({ definition, index }))
      .filter(({ definition }) => {
        if (
          activeScopes !== undefined &&
          definition.scope !== "global" &&
          !activeScopes.some((scope) =>
            shortcutScopesOverlap(definition.scope, scope),
          )
        ) {
          return false;
        }
        return definition.bindings.some((binding) =>
          matchesShortcut(binding, event),
        );
      })
      .sort(
        (a, b) =>
          specificity(b.definition.scope) - specificity(a.definition.scope) ||
          a.index - b.index,
      )
      .map(({ definition }) => definition);
  }

  helpGroups(platform: ShortcutPlatform = "unknown"): ShortcutHelpGroup[] {
    return groupShortcutsForHelp(this.list(), platform);
  }
}

/* ------------------------------------------------------------------ */
/* Built-in shortcuts (the chords the app already handles)             */
/* ------------------------------------------------------------------ */

/**
 * Curated from the shipped handlers: command palette (LibraryScreen,
 * CanvasScreen), editor keymap (Editor.tsx), palette navigation
 * (CommandPalette), dialog focus trap (panelUi), presentation
 * (PresentationView), search/replace bar, inbox capture, tools tabs,
 * and canvas Escape. Form-level Enter-to-confirm keys are omitted on
 * purpose — they are how every field works, not shortcuts to learn.
 * This set is conflict-free; a test pins that.
 */
export const DEFAULT_SHORTCUTS: readonly ShortcutDefinitionInput[] = [
  {
    id: "palette.open",
    label: "Open all commands",
    description: "Search every action by name, then run the one you pick.",
    scope: "global",
    group: "getting-around",
    bindings: "Mod+K",
  },
  {
    id: "dialog.close",
    label: "Close the open panel",
    scope: "dialog",
    group: "getting-around",
    bindings: "Escape",
  },
  {
    id: "dialog.next-control",
    label: "Move to the next control",
    description: "In an open panel, keeps moving through its controls.",
    scope: "dialog",
    group: "getting-around",
    bindings: "Tab",
  },
  {
    id: "dialog.previous-control",
    label: "Move to the previous control",
    scope: "dialog",
    group: "getting-around",
    bindings: "Shift+Tab",
  },
  {
    id: "canvas.close-tools",
    label: "Close tools or leave the focus view",
    scope: "canvas",
    group: "getting-around",
    bindings: "Escape",
  },
  {
    id: "tools.move-between-tabs",
    label: "Move between tool tabs",
    scope: "tools",
    group: "getting-around",
    bindings: ["ArrowLeft", "ArrowRight"],
  },
  {
    id: "tools.first-or-last-tab",
    label: "Jump to the first or last tool tab",
    scope: "tools",
    group: "getting-around",
    bindings: ["Home", "End"],
  },

  {
    id: "editor.undo",
    label: "Undo the last change",
    scope: "editor",
    group: "writing",
    bindings: "Mod+Z",
  },
  {
    id: "editor.redo",
    label: "Redo the change you undid",
    scope: "editor",
    group: "writing",
    bindings: ["Mod+Y", "Shift+Mod+Z"],
  },
  {
    id: "editor.bold",
    label: "Make the selected words bold",
    scope: "editor",
    group: "writing",
    bindings: "Mod+B",
  },
  {
    id: "editor.italic",
    label: "Make the selected words italic",
    scope: "editor",
    group: "writing",
    bindings: "Mod+I",
  },
  {
    id: "editor.paragraph",
    label: "Make this block a plain paragraph",
    scope: "editor",
    group: "writing",
    bindings: "Mod+Alt+0",
  },
  {
    id: "editor.heading-1",
    label: "Make this block a big heading",
    scope: "editor",
    group: "writing",
    bindings: "Mod+Alt+1",
  },
  {
    id: "editor.heading-2",
    label: "Make this block a medium heading",
    scope: "editor",
    group: "writing",
    bindings: "Mod+Alt+2",
  },
  {
    id: "editor.heading-3",
    label: "Make this block a small heading",
    scope: "editor",
    group: "writing",
    bindings: "Mod+Alt+3",
  },
  {
    id: "editor.line-break",
    label: "Start a new line without a new paragraph",
    scope: "editor",
    group: "writing",
    bindings: "Shift+Enter",
  },

  {
    id: "palette.next-command",
    label: "Move to the next command",
    scope: "command-palette",
    group: "command-list",
    bindings: "ArrowDown",
  },
  {
    id: "palette.previous-command",
    label: "Move to the previous command",
    scope: "command-palette",
    group: "command-list",
    bindings: "ArrowUp",
  },
  {
    id: "palette.jump-down",
    label: "Jump down the command list",
    scope: "command-palette",
    group: "command-list",
    bindings: "PageDown",
  },
  {
    id: "palette.jump-up",
    label: "Jump up the command list",
    scope: "command-palette",
    group: "command-list",
    bindings: "PageUp",
  },
  {
    id: "palette.first-command",
    label: "Jump to the first command",
    scope: "command-palette",
    group: "command-list",
    bindings: "Home",
  },
  {
    id: "palette.last-command",
    label: "Jump to the last command",
    scope: "command-palette",
    group: "command-list",
    bindings: "End",
  },
  {
    id: "palette.run-command",
    label: "Run the highlighted command",
    scope: "command-palette",
    group: "command-list",
    bindings: "Enter",
  },
  {
    id: "palette.close",
    label: "Close the command list",
    scope: "command-palette",
    group: "command-list",
    bindings: "Escape",
  },

  {
    id: "search.replace-one",
    label: "Replace the next match",
    scope: "search-replace",
    group: "finding-and-fixing",
    bindings: "Enter",
  },
  {
    id: "search.close",
    label: "Close search and replace",
    scope: "search-replace",
    group: "finding-and-fixing",
    bindings: "Escape",
  },

  {
    id: "inbox.capture",
    label: "Save the idea you are typing",
    description: "Works in the capture box, where Enter alone starts a new line.",
    scope: "inbox",
    group: "capturing",
    bindings: "Mod+Enter",
  },

  {
    id: "presentation.next",
    label: "Show the next slide",
    scope: "presentation",
    group: "reading-and-presenting",
    bindings: ["ArrowRight", "PageDown", "Space"],
  },
  {
    id: "presentation.previous",
    label: "Show the previous slide",
    scope: "presentation",
    group: "reading-and-presenting",
    bindings: ["ArrowLeft", "PageUp"],
  },
  {
    id: "presentation.first",
    label: "Jump to the first slide",
    scope: "presentation",
    group: "reading-and-presenting",
    bindings: "Home",
  },
  {
    id: "presentation.last",
    label: "Jump to the last slide",
    scope: "presentation",
    group: "reading-and-presenting",
    bindings: "End",
  },
  {
    id: "presentation.auto-scroll",
    label: "Start or stop auto-scroll",
    scope: "presentation",
    group: "reading-and-presenting",
    bindings: "A",
  },
  {
    id: "presentation.close",
    label: "Stop presenting",
    scope: "presentation",
    group: "reading-and-presenting",
    bindings: "Escape",
  },
];

export function createDefaultShortcutRegistry(): ShortcutRegistry {
  return new ShortcutRegistry(DEFAULT_SHORTCUTS);
}
