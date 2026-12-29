// Wave6 lane6 keyboard/shortcuts help tests: binding parsing and
// plain labels, conflict detection (including Mod expanding to Ctrl
// and Command), scope layering, event matching, registry behavior,
// help grouping/search, and the built-in set staying conflict-free.

import { describe, expect, it } from "vitest";
import {
  ariaKeyShortcuts,
  checkShortcutConflicts,
  createDefaultShortcutRegistry,
  DEFAULT_SHORTCUTS,
  findShortcutConflicts,
  formatShortcut,
  formatShortcutDefinition,
  groupShortcutsForHelp,
  matchesShortcut,
  normalizeShortcutDefinition,
  parseShortcutBinding,
  shortcutBindingFromEvent,
  shortcutBindingId,
  shortcutBindingsOverlap,
  shortcutGroupLabel,
  shortcutScopeLabel,
  shortcutScopesOverlap,
  ShortcutError,
  ShortcutRegistry,
  spokenShortcutLabel,
  type ShortcutDefinitionInput,
} from "../src/foundation/shortcuts";

function def(
  overrides: Partial<ShortcutDefinitionInput> = {},
): ShortcutDefinitionInput {
  return {
    id: "test.action",
    label: "Do the thing",
    scope: "editor",
    group: "writing",
    bindings: "Mod+K",
    ...overrides,
  };
}

/* ---------------- parsing + normalization ---------------- */

describe("parseShortcutBinding", () => {
  it("parses modifiers in any order and case", () => {
    expect(parseShortcutBinding("Shift+Mod+Z")).toEqual(
      parseShortcutBinding("mod+shift+z"),
    );
    expect(shortcutBindingId("Shift+Mod+Z")).toBe("Mod+Shift+Z");
    expect(shortcutBindingId("Escape")).toBe("Escape");
    expect(shortcutBindingId("space")).toBe("Space");
  });

  it("accepts aliases people actually type", () => {
    expect(shortcutBindingId("Cmd+K")).toBe("Meta+K");
    expect(shortcutBindingId("Control+Option+P")).toBe("Ctrl+Alt+P");
    expect(shortcutBindingId("Esc")).toBe("Escape");
    expect(shortcutBindingId("Return")).toBe("Enter");
    expect(shortcutBindingId("Down")).toBe("ArrowDown");
    expect(shortcutBindingId("Mod+Plus")).toBe("Mod++");
    expect(shortcutBindingId({ key: "k", mod: true })).toBe("Mod+K");
  });

  it("letter case is not Shift; symbol keys imply Shift", () => {
    expect(parseShortcutBinding("K").shift).toBe(false);
    expect(parseShortcutBinding("Shift+K").shift).toBe(true);
    expect(parseShortcutBinding("?")).toEqual(parseShortcutBinding("Shift+?"));
  });

  it("rejects chords that are not one clear key press", () => {
    for (const bad of [
      "",
      "Mod",
      "Ctrl+Shift",
      "Mod+Ctrl+K",
      "Mod+Meta+K",
      "Ctrl+Ctrl+K",
      "Mod+K+J",
      "Mod++",
      "Banana",
      "Mod+Banana",
    ]) {
      expect(() => parseShortcutBinding(bad), bad).toThrow(ShortcutError);
    }
    expect(() => parseShortcutBinding({ key: "Shift" })).toThrow(
      ShortcutError,
    );
  });
});

/* ---------------- plain labels ---------------- */

describe("plain labels", () => {
  it("names Mod for the platform, or both when unknown", () => {
    expect(formatShortcut("Mod+K", "windows")).toBe("Ctrl + K");
    expect(formatShortcut("Mod+K", "android")).toBe("Ctrl + K");
    expect(formatShortcut("Mod+K", "mac")).toBe("Command + K");
    expect(formatShortcut("Mod+K")).toBe("Ctrl or Command + K");
    expect(formatShortcut("Mod+Alt+1", "mac")).toBe("Command + Option + 1");
    expect(formatShortcut("Meta+K", "windows")).toBe("Windows + K");
  });

  it("uses words for special keys, never bare symbols", () => {
    expect(formatShortcut("Escape")).toBe("Escape");
    expect(formatShortcut("ArrowDown")).toBe("Down arrow");
    expect(formatShortcut("Shift+Enter")).toBe("Shift + Enter");
    expect(formatShortcut("Space")).toBe("Space");
    expect(formatShortcut("PageUp")).toBe("Page Up");
    for (const entry of DEFAULT_SHORTCUTS) {
      const normalized = normalizeShortcutDefinition(entry);
      expect(formatShortcutDefinition(normalized)).not.toMatch(/[⌘⌥⇧⌃]/);
    }
  });

  it("spoken labels read naturally", () => {
    expect(spokenShortcutLabel("Mod+K", "windows")).toBe("Control plus K");
    expect(spokenShortcutLabel("Mod+K")).toBe("Control or Command plus K");
    expect(spokenShortcutLabel("ArrowDown")).toBe("Down arrow");
    expect(spokenShortcutLabel("Mod+Plus", "mac")).toBe(
      "Command plus the plus key",
    );
  });

  it("aria-keyshortcuts lists both Mod chords when platform is unknown", () => {
    expect(ariaKeyShortcuts("Mod+K")).toBe("Control+K Meta+K");
    expect(ariaKeyShortcuts("Mod+K", "mac")).toBe("Meta+K");
    expect(ariaKeyShortcuts("Shift+Tab")).toBe("Shift+Tab");
    expect(ariaKeyShortcuts("ArrowDown")).toBe("ArrowDown");
  });

  it("scope and group labels are plain, with readable fallbacks", () => {
    expect(shortcutScopeLabel("global")).toBe("Anywhere in VersoPad");
    expect(shortcutScopeLabel("command-palette")).toBe(
      "In the all-commands list",
    );
    expect(shortcutScopeLabel("canvas/editor")).toBe("In Editor");
    expect(shortcutGroupLabel("writing")).toBe("Writing");
    expect(shortcutGroupLabel("my-custom-group")).toBe("My custom group");
  });
});

/* ---------------- conflict detection ---------------- */

describe("conflict detection", () => {
  it("same chord, same scope, different actions conflict", () => {
    const conflicts = findShortcutConflicts([
      def({ id: "a.one", label: "First thing" }),
      def({ id: "a.two", label: "Second thing", bindings: "mod+k" }),
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].kind).toBe("binding");
    expect(conflicts[0].binding).toBe("Mod+K");
    expect(conflicts[0].plainLabel).toBe("Ctrl or Command + K");
    expect(conflicts[0].message).toContain("First thing");
    expect(conflicts[0].message).toContain("Second thing");
  });

  it("Mod collides with Ctrl alone and with Command alone", () => {
    expect(shortcutBindingsOverlap("Mod+K", "Ctrl+K")).toBe(true);
    expect(shortcutBindingsOverlap("Mod+K", "Meta+K")).toBe(true);
    expect(shortcutBindingsOverlap("Ctrl+K", "Meta+K")).toBe(false);
    expect(shortcutBindingsOverlap("Mod+K", "Shift+Mod+K")).toBe(false);

    const conflicts = findShortcutConflicts([
      def({ id: "a.mod", label: "Either-key action", bindings: "Mod+K" }),
      def({ id: "a.ctrl", label: "Ctrl action", bindings: "Ctrl+K" }),
    ]);
    expect(conflicts).toHaveLength(1);
    // The named chord is the real collision, so it is reported.
    expect(conflicts[0].binding).toBe("Ctrl+K");
    expect(conflicts[0].plainLabel).toBe("Ctrl + K");
  });

  it("layered scopes do not conflict; global and nested scopes do", () => {
    expect(shortcutScopesOverlap("dialog", "presentation")).toBe(false);
    expect(shortcutScopesOverlap("global", "presentation")).toBe(true);
    expect(shortcutScopesOverlap("canvas", "canvas/editor")).toBe(true);
    expect(shortcutScopesOverlap("canvas/editor", "canvas/tools")).toBe(false);

    const layered = findShortcutConflicts([
      def({ id: "a.close", label: "Close panel", scope: "dialog", bindings: "Escape" }),
      def({ id: "a.stop", label: "Stop presenting", scope: "presentation", bindings: "Escape" }),
    ]);
    expect(layered).toEqual([]);

    const globalClash = findShortcutConflicts([
      def({ id: "a.open", label: "Open commands", scope: "global", bindings: "Mod+K" }),
      def({ id: "a.other", label: "Other thing", scope: "editor", bindings: "Ctrl+K" }),
    ]);
    expect(globalClash).toHaveLength(1);
  });

  it("alternate bindings for one action never conflict with each other", () => {
    const redo = def({
      id: "editor.redo",
      label: "Redo",
      bindings: ["Mod+Y", "Shift+Mod+Z", "Mod+Y"],
    });
    expect(normalizeShortcutDefinition(redo).bindings).toHaveLength(2);
    expect(findShortcutConflicts([redo])).toEqual([]);
    // But an alternate still conflicts with a different action.
    const conflicts = findShortcutConflicts([
      redo,
      def({ id: "a.other", label: "Other", bindings: "Ctrl+Shift+Z" }),
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].binding).toBe("Ctrl+Shift+Z");
  });

  it("duplicate ids are reported even with different chords", () => {
    const conflicts = findShortcutConflicts([
      def({ bindings: "Mod+K" }),
      def({ bindings: "Mod+J" }),
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].kind).toBe("duplicate-id");
    expect(conflicts[0].binding).toBeNull();
  });

  it("checkShortcutConflicts previews a candidate against a set", () => {
    expect(
      checkShortcutConflicts(def({ id: "new.one", bindings: "Mod+B" }), [
        def({ id: "old.one", bindings: "Ctrl+B" }),
        def({ id: "old.two", scope: "dialog", bindings: "Mod+B" }),
      ]),
    ).toHaveLength(1);
  });

  it("symbol chords conflict with or without explicit Shift", () => {
    const conflicts = findShortcutConflicts([
      def({ id: "a.help", label: "Help", bindings: "?" }),
      def({ id: "a.other", label: "Other", bindings: "Shift+?" }),
    ]);
    expect(conflicts).toHaveLength(1);
  });
});

/* ---------------- definition validation ---------------- */

describe("normalizeShortcutDefinition", () => {
  it("trims plain text and freezes the result", () => {
    const normalized = normalizeShortcutDefinition(
      def({ label: "  Open   all commands " }),
    );
    expect(normalized.label).toBe("Open all commands");
    expect(normalized.description).toBeNull();
    expect(Object.isFrozen(normalized)).toBe(true);
    expect(Object.isFrozen(normalized.bindings)).toBe(true);
  });

  it("a normalized definition round-trips as input (description null)", () => {
    const normalized = normalizeShortcutDefinition(def());
    expect(normalizeShortcutDefinition(normalized)).toEqual(normalized);
    expect(findShortcutConflicts([normalized])).toEqual([]);
    expect(new ShortcutRegistry([normalized]).size).toBe(1);
  });

  it("rejects unusable ids, labels, scopes, groups, and empty bindings", () => {
    expect(() => normalizeShortcutDefinition(def({ id: "Has Spaces" }))).toThrow(
      ShortcutError,
    );
    expect(() => normalizeShortcutDefinition(def({ label: "  " }))).toThrow(
      ShortcutError,
    );
    expect(() =>
      normalizeShortcutDefinition(def({ label: "x".repeat(81) })),
    ).toThrow(ShortcutError);
    expect(() => normalizeShortcutDefinition(def({ scope: "Bad Scope" }))).toThrow(
      ShortcutError,
    );
    expect(() => normalizeShortcutDefinition(def({ group: "" }))).toThrow(
      ShortcutError,
    );
    expect(() => normalizeShortcutDefinition(def({ bindings: [] }))).toThrow(
      ShortcutError,
    );
  });
});

/* ---------------- event matching ---------------- */

describe("event matching", () => {
  it("Mod matches Ctrl or Command, and only the exact chord", () => {
    expect(matchesShortcut("Mod+K", { key: "k", ctrlKey: true })).toBe(true);
    expect(matchesShortcut("Mod+K", { key: "K", metaKey: true })).toBe(true);
    expect(matchesShortcut("Mod+K", { key: "k" })).toBe(false);
    expect(
      matchesShortcut("Mod+K", { key: "K", ctrlKey: true, shiftKey: true }),
    ).toBe(false);
    expect(
      matchesShortcut("Mod+K", { key: "k", ctrlKey: true, altKey: true }),
    ).toBe(false);
    expect(matchesShortcut("Ctrl+K", { key: "k", metaKey: true })).toBe(false);
  });

  it("matches named and symbol keys the way browsers report them", () => {
    expect(matchesShortcut("Escape", { key: "Escape" })).toBe(true);
    expect(matchesShortcut("Space", { key: " " })).toBe(true);
    expect(matchesShortcut("?", { key: "?", shiftKey: true })).toBe(true);
    expect(matchesShortcut("Shift+Enter", { key: "Enter", shiftKey: true })).toBe(
      true,
    );
    expect(matchesShortcut("Enter", { key: "Enter", shiftKey: true })).toBe(false);
  });

  it("lone modifiers and dead keys are not chords", () => {
    expect(shortcutBindingFromEvent({ key: "Control", ctrlKey: true })).toBeNull();
    expect(shortcutBindingFromEvent({ key: "Dead" })).toBeNull();
    expect(matchesShortcut("Mod+K", { key: "Control", ctrlKey: true })).toBe(false);
    // Ctrl+Command together is its own chord, not Mod.
    const both = shortcutBindingFromEvent({
      key: "k",
      ctrlKey: true,
      metaKey: true,
    });
    expect(both).toMatchObject({ mod: false, ctrl: true, meta: true });
  });
});

/* ---------------- registry ---------------- */

describe("ShortcutRegistry", () => {
  it("refuses duplicate ids and conflicting chords by default", () => {
    const registry = new ShortcutRegistry([def({ id: "a.one" })]);
    expect(() => registry.register(def({ id: "a.one", bindings: "Mod+J" }))).toThrow(
      ShortcutError,
    );
    let caught: unknown;
    try {
      registry.register(def({ id: "a.two", label: "Clashing thing" }));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ShortcutError);
    expect((caught as ShortcutError).code).toBe("conflict");
    expect((caught as ShortcutError).conflicts[0].message).toContain(
      "Clashing thing",
    );
    expect(registry.size).toBe(1);
  });

  it("replace swaps a definition; allowConflicts keeps and reports clashes", () => {
    const registry = new ShortcutRegistry([def({ id: "a.one" })]);
    registry.register(def({ id: "a.one", label: "Renamed", bindings: "Mod+J" }), {
      replace: true,
    });
    expect(registry.get("a.one")?.label).toBe("Renamed");

    const lax = new ShortcutRegistry([], { allowConflicts: true });
    lax.register(def({ id: "a.one" }));
    lax.register(def({ id: "a.two", label: "Clashing thing" }));
    expect(lax.size).toBe(2);
    expect(lax.conflicts()).toHaveLength(1);
    expect(lax.unregister("a.two")).toBe(true);
    expect(lax.conflicts()).toEqual([]);
    expect(lax.unregister("a.two")).toBe(false);
  });

  it("lists by scope (global included), group, and plain search", () => {
    const registry = createDefaultShortcutRegistry();
    const editorScope = registry.list({ scope: "editor" }).map((d) => d.id);
    expect(editorScope).toContain("editor.bold");
    expect(editorScope).toContain("palette.open"); // global
    expect(editorScope).not.toContain("presentation.next");

    expect(
      registry.list({ group: "writing" }).every((d) => d.group === "writing"),
    ).toBe(true);
    expect(registry.list({ query: "bold" }).map((d) => d.id)).toEqual([
      "editor.bold",
    ]);
    expect(registry.list({ query: "ctrl k" }).map((d) => d.id)).toContain(
      "palette.open",
    );
    expect(registry.list({ query: "command k" }).map((d) => d.id)).toContain(
      "palette.open",
    );
    expect(registry.list({ query: "no such thing" })).toEqual([]);
  });

  it("findForEvent prefers the most specific scope and honors active scopes", () => {
    // Global + dialog Escape is a conflict on paper; allowConflicts
    // models a layered host that resolves it by specificity.
    const registry = new ShortcutRegistry(
      [
        def({ id: "a.global-escape", label: "Global escape", scope: "global", bindings: "Escape" }),
        def({ id: "a.dialog-escape", label: "Dialog escape", scope: "dialog", bindings: "Escape" }),
        def({ id: "a.open", label: "Open", scope: "global", bindings: "Mod+K" }),
      ],
      { allowConflicts: true },
    );
    expect(
      registry.findForEvent({ key: "Escape" }).map((d) => d.id),
    ).toEqual(["a.dialog-escape", "a.global-escape"]);
    expect(
      registry.findForEvent({ key: "Escape" }, ["editor"]).map((d) => d.id),
    ).toEqual(["a.global-escape"]);
    expect(
      registry.findForEvent({ key: "k", metaKey: true }, ["editor"]).map((d) => d.id),
    ).toEqual(["a.open"]);
    expect(registry.findForEvent({ key: "q" })).toEqual([]);
  });
});

/* ---------------- help grouping + built-ins ---------------- */

describe("help groups and built-in shortcuts", () => {
  it("the shipped set is conflict-free and every label is plain", () => {
    expect(findShortcutConflicts(DEFAULT_SHORTCUTS)).toEqual([]);
    const registry = createDefaultShortcutRegistry();
    expect(registry.size).toBe(DEFAULT_SHORTCUTS.length);
    expect(registry.conflicts()).toEqual([]);
    for (const definition of registry.list()) {
      expect(definition.label.length).toBeGreaterThan(0);
      expect(definition.bindings.length).toBeGreaterThan(0);
    }
  });

  it("covers the chords the app already handles", () => {
    const registry = createDefaultShortcutRegistry();
    expect(registry.get("palette.open")?.bindings.map(shortcutBindingId)).toEqual([
      "Mod+K",
    ]);
    expect(registry.get("editor.redo")?.bindings.map(shortcutBindingId)).toEqual([
      "Mod+Y",
      "Mod+Shift+Z",
    ]);
    expect(
      registry.get("presentation.next")?.bindings.map(shortcutBindingId),
    ).toEqual(["ArrowRight", "PageDown", "Space"]);
    expect(registry.get("inbox.capture")?.bindings.map(shortcutBindingId)).toEqual([
      "Mod+Enter",
    ]);
  });

  it("groups in help order with ready-to-render plain rows", () => {
    const groups = createDefaultShortcutRegistry().helpGroups("windows");
    expect(groups.map((group) => group.id)).toEqual([
      "getting-around",
      "writing",
      "command-list",
      "finding-and-fixing",
      "capturing",
      "reading-and-presenting",
    ]);
    const writing = groups.find((group) => group.id === "writing");
    const redo = writing?.items.find((item) => item.id === "editor.redo");
    expect(redo?.keysLabel).toBe("Ctrl + Y or Ctrl + Shift + Z");
    expect(redo?.spokenLabel).toBe(
      "Control plus Y, or Control plus Shift plus Z",
    );
    expect(redo?.scopeLabel).toBe("In the writing area");
    expect(redo?.ariaKeyShortcuts).toBe("Control+Y Control+Shift+Z");

    const mac = groupShortcutsForHelp(
      createDefaultShortcutRegistry().list({ group: "getting-around" }),
      "mac",
    );
    expect(mac[0].items[0].keysLabel).toBe("Command + K");
  });

  it("custom groups sort after known ones, alphabetically", () => {
    const groups = groupShortcutsForHelp([
      normalizeShortcutDefinition(def({ id: "a.z", group: "zeta" })),
      normalizeShortcutDefinition(def({ id: "a.w", group: "writing", bindings: "Mod+J" })),
      normalizeShortcutDefinition(def({ id: "a.a", group: "alpha", bindings: "Mod+H" })),
    ]);
    expect(groups.map((group) => group.id)).toEqual(["writing", "alpha", "zeta"]);
    expect(groups[1].label).toBe("Alpha");
  });
});
